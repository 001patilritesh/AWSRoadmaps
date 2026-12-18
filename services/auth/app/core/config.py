"""Auth service settings, loaded once from the environment / services/auth/.env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SERVICE_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = SERVICE_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8")

    app_name: str = "AWS Roadmaps Auth Service"
    environment: Literal["development", "test", "production"] = "development"
    database_url: str
    # Only the Next.js BFF calls this service server-to-server, so no browser origins by default.
    cors_origins: list[str] = []

    # --- JWT (access tokens) --------------------------------------------------
    jwt_issuer: str = "http://localhost:8101"
    jwt_audience: str = "awsroadmaps-api"
    jwt_algorithm: Literal["EdDSA"] = "EdDSA"
    access_token_ttl_seconds: int = Field(default=900, ge=60, le=3600)
    jwt_leeway_seconds: int = Field(default=30, ge=0, le=120)
    # Ed25519 private keys as <kid>.pem; generate with scripts/generate_signing_key.py
    signing_keys_dir: Path = SERVICE_ROOT / "keys"
    # Which key signs new tokens; None = the newest key in signing_keys_dir.
    active_signing_kid: str | None = None

    # --- Refresh tokens / sessions --------------------------------------------
    refresh_token_idle_ttl_days: int = Field(default=14, ge=1, le=90)
    refresh_token_absolute_ttl_days: int = Field(default=30, ge=1, le=365)
    # Reuse of a just-rotated refresh token within this window is treated as a benign race
    # (two tabs refreshing at once) instead of theft. Keep it short.
    refresh_reuse_grace_seconds: int = Field(default=10, ge=0, le=60)

    # --- Cookies (set by the Next.js BFF, values shared through this contract) -
    cookie_secure: bool = True

    # --- Abuse protection -----------------------------------------------------
    # Per-IP limits on login, sign-up and one-time codes (app/api/rate_limits.py), kept in memory.
    rate_limits_enabled: bool = True
    # Only these peers (the Next.js BFF) may set X-Forwarded-For to report the real client IP.
    trusted_proxies: list[str] = ["127.0.0.1", "::1"]

    # --- Accounts -------------------------------------------------------------
    allow_self_registration: bool = True
    # When false, new accounts are marked verified on creation (useful for local demos only).
    require_email_verification: bool = True
    password_min_length: int = Field(default=12, ge=8)
    password_max_length: int = Field(default=128, ge=64)

    # --- One-time codes (6 digits, sent by email) -----------------------------------
    # HMAC key for stored codes, so a leaked database row can't be brute-forced offline.
    otp_secret: SecretStr = Field(min_length=32)
    otp_ttl_minutes: int = Field(default=10, ge=1, le=60)
    # Wrong guesses allowed per code before it is burned (6 digits = 1 in 1,000,000 per guess).
    otp_max_attempts: int = Field(default=5, ge=1, le=10)

    # --- Email service (services/email) ---------------------------------------------
    email_service_url: str = "http://127.0.0.1:8102"
    email_service_api_key: SecretStr = Field(min_length=32)
    email_service_timeout_seconds: float = Field(default=5.0, gt=0, le=30)

    @model_validator(mode="after")
    def _check_consistency(self) -> Self:
        if self.refresh_token_absolute_ttl_days < self.refresh_token_idle_ttl_days:
            raise ValueError("refresh absolute lifetime must be >= idle lifetime")
        if self.environment == "production":
            if not self.cookie_secure:
                raise ValueError("cookie_secure must be true in production")
            if not self.jwt_issuer.startswith("https://"):
                raise ValueError("jwt_issuer must be an https URL in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()  # values come from the environment / .env
