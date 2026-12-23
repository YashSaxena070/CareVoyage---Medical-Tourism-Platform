from types import SimpleNamespace

import anthropic
import httpx2
import pytest
from pydantic import BaseModel

from app.config import Settings
from app.services.llm import LanguageModel


class Answer(BaseModel):
    text: str


def model(fake, **more):
    settings = Settings(**{"llm_enabled": True, "llm_deadline_seconds": 0.2, **more})
    return LanguageModel(settings, SimpleNamespace(beta=SimpleNamespace(messages=fake)))


async def ask(m, **more):
    return await m.ask(task="test", instructions="Rules", content="Question", output=Answer, **more)


async def test_the_request_has_the_expected_shape(fake):
    fake.answer = {"text": "Hello"}
    reply = await ask(model(fake), context="Long and stable")
    assert reply.value.text == "Hello"
    assert reply.engine == "claude-opus-5-6"
    request = fake.calls[0]
    assert request["model"] == "claude-opus-5-6"
    assert request["output_config"] == {"effort": "low"}
    assert request["fallbacks"] == "default"
    assert request["betas"] == ["server-side-fallback-2026-07-01"]
    assert [b.get("cache_control") for b in request["system"]] == [None, {"type": "ephemeral"}]
    # These are refused by the current models
    assert not {"temperature", "top_p", "top_k", "thinking", "tool_choice"} & set(request)
    assert [m["role"] for m in request["messages"]] == ["user"]


async def test_a_switched_off_model_is_never_called(fake):
    assert await ask(model(fake, llm_enabled=False)) is None
    assert fake.calls == []


@pytest.mark.parametrize("reason", ["refusal", "max_tokens", "schema_enforcement_failed"])
async def test_unfinished_answers_are_not_used(fake, reason):
    fake.stop_reason = reason
    assert await ask(model(fake)) is None


async def test_answers_that_do_not_fit_the_schema(fake):
    fake.answer = {"something": "else"}
    assert await ask(model(fake)) is None


async def test_a_slow_model_does_not_block_the_patient(fake):
    fake.answer, fake.delay = {"text": "too late"}, 5
    assert await ask(model(fake)) is None


def failure(kind, status):
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    return kind("problem", response=httpx2.Response(status, request=request), body=None)


@pytest.mark.parametrize(
    "error",
    [
        failure(anthropic.AuthenticationError, 401), failure(anthropic.NotFoundError, 404), failure(anthropic.RateLimitError, 429), failure(anthropic.InternalServerError, 500),
        anthropic.APIConnectionError(request=httpx2.Request("POST", "https://api.anthropic.com/v1/messages")), TypeError("Could not resolve authentication method."),
    ],
    ids=lambda e: type(e).__name__,
)  # fmt: skip
async def test_every_failure_ends_in_the_rules(fake, error):
    fake.answer = error
    assert await ask(model(fake)) is None


async def test_programming_errors_are_not_hidden(fake):
    fake.answer = TypeError("unexpected keyword")
    with pytest.raises(TypeError):
        await ask(model(fake))
