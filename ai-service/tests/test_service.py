import pytest
from pydantic import ValidationError

from app.config import Settings


def test_health_is_open_and_says_that_no_model_is_used(client):
    answer = client.get("/health", headers={"X-Internal-Token": ""})
    assert answer.status_code == 200
    assert answer.json()["status"] == "ok"
    assert answer.json()["model"] is None


@pytest.mark.parametrize("token", ["", "wrong", "dev-only-ai-token "])
def test_every_other_address_needs_the_internal_token(client, token):
    body = {"messages": [{"role": "USER", "text": "Hello"}], "language": "en", "knowledge": []}
    for path in ("/v1/assistant", "/v1/discovery", "/v1/cost-explainer", "/v1/message-draft", "/v1/documents/extract"):
        assert client.post(path, json=body, headers={"X-Internal-Token": token}).status_code == 401


def test_production_refuses_the_development_token():
    with pytest.raises(ValidationError, match="AI_INTERNAL_TOKEN"):
        Settings(environment="production")
    with pytest.raises(ValidationError, match="AI_INTERNAL_TOKEN"):
        Settings(environment="production", internal_token="short")
    assert Settings(environment="production", internal_token="x" * 40)


def test_a_model_is_off_unless_the_operator_switches_it_on(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "present-on-this-machine")
    assert Settings().llm_enabled is False
    assert Settings().llm_patient_data is False
