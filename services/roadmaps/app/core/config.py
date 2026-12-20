"""Roadmaps service settings, loaded once from the environment / services/roadmaps/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8")

    app_name: str = "AWS Roadmaps - Roadmaps Service"
    database_url: str
    # Only the Next.js BFF calls this service, so no browser origins by default.
    cors_origins: list[str] = []

    # --- Access-token verification (tokens are issued by the auth service) ----
    auth_jwks_url: str = "http://127.0.0.1:8101/.well-known/jwks.json"
    jwt_issuer: str = "http://localhost:8101"
    jwt_audience: str = "awsroadmaps-api"
    jwt_leeway_seconds: int = Field(default=30, ge=0, le=120)
    jwks_cache_seconds: int = Field(default=300, ge=30, le=3600)
    jwks_timeout_seconds: float = Field(default=3.0, gt=0, le=30)


@lru_cache
def get_settings() -> Settings:
    return Settings()  # values come from the environment / .env
