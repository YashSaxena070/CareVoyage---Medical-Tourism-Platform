"""Shared request dependencies: the internal token and the language model."""

import hmac
from functools import lru_cache
from typing import Annotated

from fastapi import Depends, Header, HTTPException

from app.config import Settings, get_settings
from app.services.llm import LanguageModel

SettingsDep = Annotated[Settings, Depends(get_settings)]


def require_internal_token(settings: SettingsDep, x_internal_token: Annotated[str | None, Header()] = None) -> None:
    """Only the backend may call this service. The network already keeps others out, the token is the second lock."""
    expected = settings.internal_token.get_secret_value()
    if not hmac.compare_digest((x_internal_token or "").encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Unknown caller")


@lru_cache
def _shared_model() -> LanguageModel:
    return LanguageModel(get_settings())


def get_language_model() -> LanguageModel:
    return _shared_model()


ModelDep = Annotated[LanguageModel, Depends(get_language_model)]
