"""Email service settings, loaded once from the environment / services/email/.env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SERVICE_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = SERVICE_ROOT / ".env"

# 32 random bytes as URL-safe base64 is 43 characters; shorter keys are too guessable.
MIN_API_KEY_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8")

    app_name: str = "AWS Roadmaps Email Service"
    environment: Literal["development", "test", "production"] = "development"

    # --- Callers ------------------------------------------------------------------
    # Shared secret other services send as `X-Internal-Api-Key`. Never exposed to browsers.
    internal_api_key: SecretStr = Field(min_length=MIN_API_KEY_LENGTH)

    # --- Content ------------------------------------------------------------------
    # Links in emails (e.g. "reset your password") point at the Next.js app.
    frontend_url: str = "http://localhost:3100"
    email_from: str = "AWS Roadmaps <no-reply@awsroadmaps.local>"

    # --- Delivery -----------------------------------------------------------------
    # console = log the email (development/test only); smtp = Gmail, Mailpit or a provider.
    email_backend: Literal["console", "smtp"] = "console"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_starttls: bool = True
    smtp_timeout_seconds: float = Field(default=10.0, gt=0, le=60)
    # Transient failures (network, 4xx replies) are retried with exponential backoff.
    send_attempts: int = Field(default=3, ge=1, le=10)
    retry_max_wait_seconds: float = Field(default=10.0, ge=0, le=120)

    @model_validator(mode="after")
    def _check_consistency(self) -> Self:
        if self.email_backend == "smtp" and bool(self.smtp_username) != bool(self.smtp_password):
            raise ValueError("smtp_username and smtp_password must be set together")
        if self.environment == "production":
            if self.email_backend != "smtp":
                raise ValueError("email_backend must be smtp in production")
            if not self.smtp_starttls:
                raise ValueError("smtp_starttls must be true in production")
            if not self.frontend_url.startswith("https://"):
                raise ValueError("frontend_url must be an https URL in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()  # values come from the environment / .env
