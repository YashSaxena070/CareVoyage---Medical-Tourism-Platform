"""The only door to a language model. Every problem ends in None, and the caller falls back to its rules."""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ValidationError

from app.config import Settings
from app.services.providers import Effort, ModelError, Provider
from app.services.providers.claude import Claude
from app.services.providers.groq import Groq

log = logging.getLogger("carevoyage.ai.llm")


@dataclass(frozen=True)
class Reply[T: BaseModel]:
    value: T
    engine: str


class LanguageModel:
    def __init__(self, settings: Settings, client: Any = None):
        self._settings = settings
        self._provider: Provider = Groq(settings, client) if settings.llm_provider == "groq" else Claude(settings, client)

    @property
    def enabled(self) -> bool:
        return self._settings.llm_enabled

    async def ask[T: BaseModel](
        self, *, task: str, instructions: str, content: str, output: type[T], context: str | None = None, effort: Effort = "low"
    ) -> Reply[T] | None:
        """Returns a validated answer or None. Logs numbers and reasons, never the text."""
        if not self.enabled:
            return None
        started = time.perf_counter()
        try:
            async with asyncio.timeout(self._settings.llm_deadline_seconds):
                answer = await self._provider.answer(
                    instructions=instructions, context=context, content=content, output=output, effort=effort
                )
        except TimeoutError:
            log.warning("%s: no answer within %.0f s", task, self._settings.llm_deadline_seconds)
        except ModelError as e:
            log.log(logging.ERROR if e.setup else logging.WARNING, "%s: %s", task, e)
        except ValidationError:
            log.warning("%s: the answer did not match the schema", task)
        else:
            log.info(
                "%s: %s, %s, %.1f s, tokens in %s cached %s out %s",
                task,
                answer.model,
                answer.finish,
                time.perf_counter() - started,
                answer.tokens_in,
                answer.tokens_cached,
                answer.tokens_out,
            )
            if answer.value is not None:
                return Reply(answer.value, answer.model)
        return None
