"""Settings from the environment. The defaults suit a developer machine and are refused in production."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEVELOPMENT_TOKEN = "dev-only-ai-token"  # noqa: S105 - refused in production, see below


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AI_", extra="ignore")

    environment: Literal["development", "production"] = "development"
    internal_token: SecretStr = SecretStr(DEVELOPMENT_TOKEN)

    # Sending text to a language model is a decision of the operator. A key on the machine is not enough.
    llm_enabled: bool = False
    # Message drafts and documents concern patients. This needs a data processing agreement with the model provider.
    llm_patient_data: bool = False
    model: str = "claude-opus-5-6"
    # The backend waits 45 seconds, so the rules still have time to answer after a slow model.
    llm_deadline_seconds: float = Field(default=38, gt=0, le=120)

    max_upload_bytes: int = 25 * 1024 * 1024
    max_pages: int = 30
    ocr_languages: str = "eng"

    @model_validator(mode="after")
    def _refuse_development_token(self) -> "Settings":
        token = self.internal_token.get_secret_value()
        if self.environment == "production" and (token == DEVELOPMENT_TOKEN or len(token) < 32):
            raise ValueError("AI_INTERNAL_TOKEN must be a random value of at least 32 characters in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
