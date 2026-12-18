import pytest
from pydantic import ValidationError

from app.core.config import Settings

DB = "postgresql+psycopg://u:p@localhost:5432/auth"


def _settings(**overrides: object) -> Settings:
    return Settings(database_url=DB, _env_file=None, **overrides)  # type: ignore[arg-type]


def test_defaults_follow_the_auth_plan() -> None:
    settings = _settings()

    assert settings.jwt_algorithm == "EdDSA"
    assert settings.access_token_ttl_seconds == 900
    assert settings.refresh_token_idle_ttl_days == 14
    assert settings.refresh_token_absolute_ttl_days == 30
    assert settings.password_min_length == 12
    assert settings.cookie_secure is True


def test_access_token_ttl_is_bounded() -> None:
    with pytest.raises(ValidationError):
        _settings(access_token_ttl_seconds=86_400)


def test_absolute_refresh_lifetime_must_cover_idle_lifetime() -> None:
    with pytest.raises(ValidationError, match="absolute lifetime"):
        _settings(refresh_token_idle_ttl_days=30, refresh_token_absolute_ttl_days=7)


def test_production_requires_secure_cookies() -> None:
    with pytest.raises(ValidationError, match="cookie_secure"):
        _settings(environment="production", cookie_secure=False, jwt_issuer="https://auth.x")


def test_production_requires_https_issuer() -> None:
    with pytest.raises(ValidationError, match="https"):
        _settings(environment="production", jwt_issuer="http://auth.x")


PRODUCTION: dict[str, object] = {
    "environment": "production",
    "jwt_issuer": "https://auth.example.com",
}


def test_production_accepts_secure_configuration() -> None:
    settings = _settings(**PRODUCTION)

    assert settings.environment == "production"


def test_email_verification_is_required_by_default() -> None:
    assert _settings().require_email_verification is True


def test_one_time_codes_default_to_ten_minutes_and_five_attempts() -> None:
    settings = _settings()

    assert (settings.otp_ttl_minutes, settings.otp_max_attempts) == (10, 5)


@pytest.mark.parametrize("field", ["otp_secret", "email_service_api_key"])
def test_short_secrets_are_rejected(field: str) -> None:
    with pytest.raises(ValidationError, match=field):
        _settings(**{field: "too-short"})
