import pytest
from pydantic import ValidationError

from app.adapters.console import ConsoleEmailSender
from app.adapters.factory import build_sender
from app.adapters.smtp import SmtpEmailSender
from app.core.config import Settings

KEY = "k" * 40
PRODUCTION: dict[str, object] = {
    "environment": "production",
    "email_backend": "smtp",
    "smtp_username": "app@example.com",
    "smtp_password": "app-password",
    "frontend_url": "https://app.example.com",
}


def _settings(**overrides: object) -> Settings:
    values: dict[str, object] = {"internal_api_key": KEY, **overrides}
    return Settings(_env_file=None, **values)  # type: ignore[arg-type]


def test_defaults_target_gmail_with_starttls() -> None:
    settings = _settings()

    assert (settings.smtp_host, settings.smtp_port, settings.smtp_starttls) == (
        "smtp.gmail.com",
        587,
        True,
    )


def test_short_api_key_is_rejected() -> None:
    with pytest.raises(ValidationError):
        _settings(internal_api_key="short")


def test_smtp_credentials_must_come_together() -> None:
    with pytest.raises(ValidationError, match="together"):
        _settings(email_backend="smtp", smtp_username="app@example.com")


def test_production_accepts_secure_configuration() -> None:
    assert isinstance(build_sender(_settings(**PRODUCTION)), SmtpEmailSender)


@pytest.mark.parametrize(
    ("override", "message"),
    [
        ({"email_backend": "console"}, "email_backend"),
        ({"smtp_starttls": False}, "smtp_starttls"),
        ({"frontend_url": "http://app.example.com"}, "frontend_url"),
    ],
)
def test_production_rejects_insecure_settings(override: dict[str, object], message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        _settings(**{**PRODUCTION, **override})


def test_console_backend_outside_production() -> None:
    assert isinstance(build_sender(_settings()), ConsoleEmailSender)
