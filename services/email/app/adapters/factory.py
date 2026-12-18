"""Builds the configured `EmailSender` (Factory: the choice depends on settings)."""

from app.adapters.console import ConsoleEmailSender
from app.adapters.sender import EmailSender
from app.adapters.smtp import SmtpEmailSender
from app.core.config import Settings


def build_sender(settings: Settings) -> EmailSender:
    if settings.email_backend == "console":
        # Settings validation already forbids this in production; double-check here.
        if settings.environment == "production":
            raise ValueError("The console email backend is not allowed in production")
        return ConsoleEmailSender()
    return SmtpEmailSender(
        host=settings.smtp_host,
        port=settings.smtp_port,
        sender=settings.email_from,
        timeout_seconds=settings.smtp_timeout_seconds,
        username=settings.smtp_username,
        password=settings.smtp_password.get_secret_value() if settings.smtp_password else None,
        use_starttls=settings.smtp_starttls,
    )
