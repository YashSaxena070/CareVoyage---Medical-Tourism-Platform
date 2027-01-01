"""Settings from the environment. The defaults suit a developer machine and are refused in production."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEVELOPMENT_TOKEN = "dev-only-ai-token"  # noqa: S105 - refused in production, see below
# The file that Docker Compose reads, so that a key is written down only once. A container has no such file.
ENV_FILE = Path(__file__).parents[2] / ".env"
DEFAULT_MODELS = {"anthropic": "claude-opus-5-6", "groq": "openai/gpt-oss-120b"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AI_", env_ignore_empty=True, extra="ignore")

    environment: Literal["development", "production"] = "development"
    internal_token: SecretStr = SecretStr(DEVELOPMENT_TOKEN)

    # Sending text to a language model is a decision of the operator. A key on the machine is not enough.
    llm_enabled: bool = False
    # Message drafts and documents concern patients. This needs a data processing agreement with the model provider.
    llm_patient_data: bool = False
    # Without a choice it is the company whose key is there, and Anthropic when both are.
    llm_provider: Literal["anthropic", "groq"] | None = None
    model: str | None = None
    anthropic_api_key: SecretStr | None = Field(default=None, validation_alias="ANTHROPIC_API_KEY")
    groq_api_key: SecretStr | None = Field(default=None, validation_alias="GROQ_API_KEY")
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

    @model_validator(mode="after")
    def _choose_model(self) -> "Settings":
        if self.llm_provider is None:
            self.llm_provider = "groq" if self.groq_api_key and not self.anthropic_api_key else "anthropic"
        self.model = self.model or DEFAULT_MODELS[self.llm_provider]
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings(_env_file=ENV_FILE)
