"""The connection to Groq. Nothing here leaves the machine."""

import json
import logging

import httpx2
import pytest
from pydantic import BaseModel

from app import config
from app.config import Settings, get_settings
from app.routers.documents import DocumentReading
from app.services.llm import LanguageModel
from app.services.providers.claude import Claude
from app.services.providers.groq import URL, Groq, strict_schema

KEY = "gsk_only_for_tests"
PRIVATE = "text that a patient wrote"


class Answer(BaseModel):
    text: str


class Wire:
    """Plays the network: keeps every request and gives the prepared answer."""

    def __init__(self, status=200, body=None, headers=None, error=None, first=None):
        self.requests: list[httpx2.Request] = []
        self._status, self._body, self._headers, self._error, self._first = status, body, headers, error, first

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(request)
        if self._error:
            raise self._error
        if self._first and len(self.requests) == 1:
            return self._first
        return httpx2.Response(self._status, json=self._body, headers=self._headers)

    def model(self, **more) -> LanguageModel:
        settings = Settings(**{"llm_enabled": True, "llm_provider": "groq", "GROQ_API_KEY": KEY, **more})
        return LanguageModel(settings, httpx2.AsyncClient(transport=httpx2.MockTransport(self)))


def completion(content, finish="stop"):
    usage = {"prompt_tokens": 900, "completion_tokens": 40, "prompt_tokens_details": {"cached_tokens": 800}}
    return {
        "model": "openai/gpt-oss-120b",
        "choices": [{"finish_reason": finish, "message": {"role": "assistant", "content": content}}],
        "usage": usage,
    }


async def ask(model, **more):
    return await model.ask(task="test", instructions="Rules", content=PRIVATE, output=Answer, **more)


async def test_the_request_has_the_expected_shape():
    wire = Wire(body=completion('{"text": "Hello"}'))
    reply = await ask(wire.model(), context="Long and stable", effort="medium")
    assert reply.value.text == "Hello"
    assert reply.engine == "openai/gpt-oss-120b"
    sent = wire.requests[0]
    assert str(sent.url) == URL
    assert sent.headers["authorization"] == f"Bearer {KEY}"
    body = json.loads(sent.content)
    assert body["model"] == "openai/gpt-oss-120b"
    # The stable part comes first, so that the provider can remember it
    assert body["messages"] == [{"role": "system", "content": "Rules\nLong and stable"}, {"role": "user", "content": PRIVATE}]
    assert body["reasoning_effort"] == "medium"
    assert body["include_reasoning"] is False
    assert body["response_format"]["type"] == "json_schema"
    assert body["response_format"]["json_schema"] == {"name": "Answer", "strict": True, "schema": strict_schema(Answer)}


def test_the_schema_requires_every_field_and_allows_nothing_else():
    class Row(BaseModel):
        title: str
        note: str | None = None

    class Table(BaseModel):
        title: str = "none"
        rows: list[Row]

    schema = strict_schema(Table)
    # "title" is a keyword of JSON schema and here also the name of a field
    assert schema["required"] == ["title", "rows"]
    assert schema["properties"]["title"] == {"type": "string"}
    assert schema["$defs"]["Row"]["required"] == ["title", "note"]
    assert schema["$defs"]["Row"]["properties"]["note"] == {"anyOf": [{"type": "string"}, {"type": "null"}]}
    assert schema["additionalProperties"] is False
    assert schema["$defs"]["Row"]["additionalProperties"] is False
    assert "MEDICAL_REPORT" in strict_schema(DocumentReading)["properties"]["document_type"]["enum"]


@pytest.mark.parametrize(
    "body",
    [
        completion('{"text": "cut o', finish="length"),
        completion('{"something": "else"}'),
        completion("no json"),
        completion(None),
        {"unknown": "form"},
        {"choices": []},
        [],
    ],
)
async def test_unusable_answers_end_in_the_rules(body):
    assert await ask(Wire(body=body).model()) is None


@pytest.mark.parametrize(
    ("status", "code", "level", "expected"),
    [
        (401, "invalid_api_key", logging.ERROR, "Check GROQ_API_KEY and AI_MODEL"),
        (404, "model_not_found", logging.ERROR, "Check GROQ_API_KEY and AI_MODEL"),
        (400, "model_decommissioned", logging.ERROR, "Check GROQ_API_KEY and AI_MODEL"),
        (400, "json_validate_failed", logging.WARNING, "status 400 (json_validate_failed)"),
        (413, "rate_limit_exceeded", logging.WARNING, "larger than the account may send"),
        (429, "rate_limit_exceeded", logging.WARNING, "next try in 7 s"),
        (503, None, logging.WARNING, "status 503"),
    ],
)
async def test_refusals_end_in_the_rules_and_leave_a_useful_log(caplog, status, code, level, expected):
    # The provider repeats parts of the request in its message
    body = {"error": {"message": f"Problem with: {PRIVATE}", "type": "invalid_request_error", "code": code}}
    with caplog.at_level(logging.INFO, "carevoyage.ai.llm"):
        assert await ask(Wire(status, body, {"retry-after": "7"}).model()) is None
    (entry,) = caplog.records
    assert entry.levelno == level
    assert expected in entry.getMessage()
    assert PRIVATE not in caplog.text
    assert KEY not in caplog.text


@pytest.mark.parametrize("code", ["json_validate_failed", "output_parse_failed"])
async def test_an_answer_that_groq_cannot_read_is_asked_for_once_more(code):
    bad = {"error": {"message": "Parsing failed", "type": "invalid_request_error", "code": code}}
    wire = Wire(body=completion('{"text": "Hello"}'), first=httpx2.Response(400, json=bad))
    assert (await ask(wire.model())).value.text == "Hello"
    assert [r.content for r in wire.requests] == [wire.requests[0].content] * 2
    # A third try would only use up the limits of the account
    wire = Wire(400, bad)
    assert await ask(wire.model()) is None
    assert len(wire.requests) == 2


@pytest.mark.parametrize(
    ("status", "code"), [(400, "invalid_request"), (401, "invalid_api_key"), (429, "rate_limit_exceeded"), (503, None)]
)
async def test_other_refusals_are_final(status, code):
    wire = Wire(status, {"error": {"code": code}})
    assert await ask(wire.model()) is None
    assert len(wire.requests) == 1


async def test_no_connection_and_no_key(caplog):
    assert await ask(Wire(error=httpx2.ConnectError("unreachable")).model()) is None
    wire = Wire(body=completion('{"text": "Hello"}'))
    assert await ask(wire.model(GROQ_API_KEY=None)) is None
    assert "GROQ_API_KEY is missing" in caplog.text
    assert wire.requests == []


async def test_a_switched_off_model_is_never_called():
    wire = Wire(body=completion('{"text": "Hello"}'))
    assert await ask(wire.model(llm_enabled=False)) is None
    assert wire.requests == []


@pytest.mark.parametrize(
    ("environment", "provider", "model"),
    [
        ({}, "anthropic", "claude-opus-5-6"),
        ({"ANTHROPIC_API_KEY": "a"}, "anthropic", "claude-opus-5-6"),
        ({"GROQ_API_KEY": "g"}, "groq", "openai/gpt-oss-120b"),
        ({"GROQ_API_KEY": "g", "ANTHROPIC_API_KEY": "a"}, "anthropic", "claude-opus-5-6"),
        ({"GROQ_API_KEY": "g", "ANTHROPIC_API_KEY": "a", "AI_LLM_PROVIDER": "groq"}, "groq", "openai/gpt-oss-120b"),
        # Docker Compose hands over empty values for lines without one
        ({"GROQ_API_KEY": "g", "ANTHROPIC_API_KEY": "", "AI_LLM_PROVIDER": "", "AI_MODEL": ""}, "groq", "openai/gpt-oss-120b"),
        ({"GROQ_API_KEY": "g", "AI_MODEL": "openai/gpt-oss-20b"}, "groq", "openai/gpt-oss-20b"),
    ],
)
def test_the_key_decides_which_company_is_asked(monkeypatch, environment, provider, model):
    for name, value in environment.items():
        monkeypatch.setenv(name, value)
    settings = Settings()
    assert (settings.llm_provider, settings.model) == (provider, model)
    assert isinstance(LanguageModel(settings)._provider, Groq if provider == "groq" else Claude)


def test_the_file_with_the_keys_is_read_and_the_environment_wins(monkeypatch, tmp_path):
    file = tmp_path / ".env"
    file.write_text("DEMO_PASSWORD=not for this service\nAI_LLM_ENABLED=true\nGROQ_API_KEY=from-the-file\n", encoding="utf-8")
    monkeypatch.setattr(config, "ENV_FILE", file)
    get_settings.cache_clear()
    try:
        assert get_settings().llm_enabled is True
        assert get_settings().groq_api_key.get_secret_value() == "from-the-file"
        assert "from-the-file" not in repr(get_settings())
        get_settings.cache_clear()
        monkeypatch.setenv("GROQ_API_KEY", "from-the-environment")
        assert get_settings().groq_api_key.get_secret_value() == "from-the-environment"
    finally:
        get_settings.cache_clear()
