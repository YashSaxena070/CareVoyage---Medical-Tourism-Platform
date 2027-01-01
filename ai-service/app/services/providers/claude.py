"""Claude, through the SDK of Anthropic."""

import anthropic
from pydantic import BaseModel

from app.config import Settings
from app.services.providers import Answer, Effort, ModelError

# If a safety classifier declines a request, the API answers it with another Claude model in the same call.
FALLBACK_BETA = "server-side-fallback-2026-07-01"


class Claude:
    def __init__(self, settings: Settings, client: anthropic.AsyncAnthropic | None = None):
        self._settings = settings
        self._client = client

    async def answer[T: BaseModel](
        self, *, instructions: str, context: str | None, content: str, output: type[T], effort: Effort
    ) -> Answer[T]:
        system = [{"type": "text", "text": instructions}]
        if context:
            system.append({"type": "text", "text": context})
        system[-1]["cache_control"] = {"type": "ephemeral"}
        try:
            if self._client is None:
                key = self._settings.anthropic_api_key
                # Without a key the SDK looks for a sign-in on this machine
                self._client = anthropic.AsyncAnthropic(api_key=key.get_secret_value() if key else None, max_retries=1)
            response = await self._client.beta.messages.parse(
                model=self._settings.model,
                max_tokens=16_000,
                system=system,
                messages=[{"role": "user", "content": content}],
                output_config={"effort": effort},
                output_format=output,
                betas=[FALLBACK_BETA],
                fallbacks="default",
            )
        except (anthropic.AuthenticationError, anthropic.PermissionDeniedError, anthropic.NotFoundError) as e:
            raise ModelError(f"refused with status {e.status_code}. Check the credentials and AI_MODEL", setup=True) from e
        except anthropic.RateLimitError as e:
            raise ModelError("rate limited") from e
        except anthropic.APIStatusError as e:
            raise ModelError(f"status {e.status_code}, request {e.request_id}") from e
        except anthropic.APIConnectionError as e:
            raise ModelError(f"no connection ({type(e.__cause__ or e).__name__})") from e
        except TypeError as e:
            # The SDK reports missing credentials this way
            if "authentication" not in str(e):
                raise
            raise ModelError("no credentials for the language model", setup=True) from e
        usage = response.usage
        return Answer(
            # Anything but a regular end (refusal, max_tokens, schema_enforcement_failed) is not used
            value=response.parsed_output if response.stop_reason == "end_turn" else None,
            model=response.model,
            finish=response.stop_reason,
            tokens_in=usage.input_tokens,
            tokens_cached=usage.cache_read_input_tokens,
            tokens_out=usage.output_tokens,
        )
