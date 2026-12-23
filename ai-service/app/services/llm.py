"""The only place that talks to a language model. Every problem ends in None, and the caller falls back to its rules."""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Literal

import anthropic
from pydantic import BaseModel, ValidationError

from app.config import Settings

log = logging.getLogger("carevoyage.ai.llm")

# If a safety classifier declines a request, the API answers it with another Claude model in the same call.
FALLBACK_BETA = "server-side-fallback-2026-07-01"


@dataclass(frozen=True)
class Reply[T: BaseModel]:
    value: T
    engine: str


class LanguageModel:
    def __init__(self, settings: Settings, client: anthropic.AsyncAnthropic | None = None):
        self._settings = settings
        self._client = client

    @property
    def enabled(self) -> bool:
        return self._settings.llm_enabled

    async def ask[T: BaseModel](
        self,
        *,
        task: str,
        instructions: str,
        content: str,
        output: type[T],
        context: str | None = None,
        effort: Literal["low", "medium"] = "low",
    ) -> Reply[T] | None:
        """Returns a validated answer or None. Logs numbers and reasons, never the text."""
        if not self.enabled:
            return None
        system = [{"type": "text", "text": instructions}]
        if context:
            system.append({"type": "text", "text": context})
        system[-1]["cache_control"] = {"type": "ephemeral"}
        started = time.perf_counter()
        try:
            if self._client is None:
                # Takes its credentials from the environment
                self._client = anthropic.AsyncAnthropic(max_retries=1)
            async with asyncio.timeout(self._settings.llm_deadline_seconds):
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
        except TimeoutError:
            log.warning("%s: no answer within %.0f s", task, self._settings.llm_deadline_seconds)
        except (anthropic.AuthenticationError, anthropic.PermissionDeniedError, anthropic.NotFoundError) as e:
            log.error("%s: refused with status %s. Check the credentials and AI_MODEL", task, e.status_code)
        except anthropic.RateLimitError:
            log.warning("%s: rate limited", task)
        except anthropic.APIStatusError as e:
            log.warning("%s: status %s, request %s", task, e.status_code, e.request_id)
        except anthropic.APIConnectionError as e:
            log.warning("%s: no connection (%s)", task, type(e.__cause__ or e).__name__)
        except ValidationError:
            log.warning("%s: the answer did not match the schema", task)
        except TypeError as e:
            # The SDK reports missing credentials this way
            if "authentication" not in str(e):
                raise
            log.error("%s: no credentials for the language model", task)
        else:
            usage = response.usage
            log.info(
                "%s: %s, %s, %.1f s, tokens in %s cached %s out %s",
                task,
                response.model,
                response.stop_reason,
                time.perf_counter() - started,
                usage.input_tokens,
                usage.cache_read_input_tokens,
                usage.output_tokens,
            )
            # Anything but a regular end (refusal, max_tokens, schema_enforcement_failed) is not used
            if response.stop_reason == "end_turn" and response.parsed_output is not None:
                return Reply(response.parsed_output, response.model)
        return None
