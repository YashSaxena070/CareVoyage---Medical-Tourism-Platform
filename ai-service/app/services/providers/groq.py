"""Open models that run at Groq. A single address is needed, so there is no SDK. https://console.groq.com/docs/api-reference"""

from typing import Any

import httpx2
from pydantic import BaseModel

from app.config import Settings
from app.services.providers import Answer, Effort, ModelError

URL = "https://api.groq.com/openai/v1/chat/completions"
# Reasoning counts as well. Groq holds this amount against the limit per minute, so a high value blocks small accounts.
MAX_TOKENS = 3_000
# Now and then the model builds an answer that Groq itself cannot read. That is chance, so asking again helps.
UNREADABLE = ("json_validate_failed", "output_parse_failed")


class Groq:
    def __init__(self, settings: Settings, client: httpx2.AsyncClient | None = None):
        self._settings = settings
        self._client = client

    async def answer[T: BaseModel](
        self, *, instructions: str, context: str | None, content: str, output: type[T], effort: Effort
    ) -> Answer[T]:
        key = self._settings.groq_api_key
        if key is None:
            raise ModelError("GROQ_API_KEY is missing", setup=True)
        if self._client is None:
            self._client = httpx2.AsyncClient(timeout=self._settings.llm_deadline_seconds, transport=httpx2.AsyncHTTPTransport(retries=1))
        request = {
            "model": self._settings.model,
            # The part that never changes comes first. Groq then remembers it and does not count it again.
            "messages": [
                {"role": "system", "content": f"{instructions}\n{context}" if context else instructions},
                {"role": "user", "content": content},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": output.__name__, "strict": True, "schema": strict_schema(output)},
            },
            "reasoning_effort": effort,
            "include_reasoning": False,
            "max_completion_tokens": MAX_TOKENS,
        }
        headers = {"Authorization": f"Bearer {key.get_secret_value()}"}
        try:
            response = await self._client.post(URL, json=request, headers=headers)
            if response.status_code == httpx2.codes.BAD_REQUEST and _kind(response) in UNREADABLE:
                response = await self._client.post(URL, json=request, headers=headers)
        except httpx2.HTTPError as e:
            raise ModelError(f"no connection ({type(e).__name__})") from e
        if response.status_code != httpx2.codes.OK:
            raise _refusal(response)
        try:
            body = response.json()
            choice, usage = body["choices"][0], body["usage"]
            finish, text = choice["finish_reason"], choice["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as e:
            raise ModelError(f"an answer of an unknown form ({type(e).__name__})") from e
        return Answer(
            value=output.model_validate_json(text) if finish == "stop" and text else None,
            model=body.get("model", self._settings.model),
            finish=finish,
            tokens_in=usage.get("prompt_tokens", 0),
            tokens_cached=(usage.get("prompt_tokens_details") or {}).get("cached_tokens", 0),
            tokens_out=usage.get("completion_tokens", 0),
        )


def _kind(response: httpx2.Response) -> str:
    """Names the kind of the problem. The message of the provider can repeat parts of the text, so it is left out."""
    try:
        error = response.json()["error"]
        return error.get("code") or error.get("type") or "unknown"
    except (ValueError, KeyError, TypeError, AttributeError):
        return "unknown"


def _refusal(response: httpx2.Response) -> ModelError:
    status, kind = response.status_code, _kind(response)
    if status in (401, 403, 404) or kind == "model_decommissioned":
        return ModelError(f"refused with status {status} ({kind}). Check GROQ_API_KEY and AI_MODEL", setup=True)
    if status == 413:
        return ModelError("the request is larger than the account may send in a minute")
    if status == 429:
        return ModelError(f"rate limited, next try in {response.headers.get('retry-after', '?')} s")
    return ModelError(f"status {status} ({kind})")


def strict_schema(output: type[BaseModel]) -> dict[str, Any]:
    """The JSON schema as strict mode wants it: every field is required and nothing else is allowed."""

    def walk(node: Any, holds_names: bool = False) -> Any:
        if isinstance(node, list):
            return [walk(n) for n in node]
        if not isinstance(node, dict):
            return node
        # Below "properties" and "$defs" the keys are names that we chose, everywhere else they are keywords
        kept = {
            k: walk(v, not holds_names and k in ("properties", "$defs"))
            for k, v in node.items()
            if holds_names or k not in ("title", "default")
        }
        if not holds_names and kept.get("type") == "object":
            kept |= {"required": list(kept.get("properties", {})), "additionalProperties": False}
        return kept

    return walk(output.model_json_schema())
