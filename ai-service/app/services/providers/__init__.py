"""What the connections to all language models have in common."""

from dataclasses import dataclass
from typing import Literal, Protocol

from pydantic import BaseModel

type Effort = Literal["low", "medium"]


class ModelError(Exception):
    """The provider gave no answer. `setup` is true when only the operator can change that."""

    def __init__(self, reason: str, *, setup: bool = False):
        super().__init__(reason)
        self.setup = setup


@dataclass(frozen=True)
class Answer[T: BaseModel]:
    value: T | None
    """None when the model stopped before the end of its answer."""
    model: str
    finish: str
    tokens_in: int
    tokens_cached: int
    tokens_out: int


class Provider(Protocol):
    async def answer[T: BaseModel](
        self, *, instructions: str, context: str | None, content: str, output: type[T], effort: Effort
    ) -> Answer[T]: ...
