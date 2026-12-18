import logging

import pytest
from pydantic import TypeAdapter

from app.adapters.sender import EmailDeliveryError
from app.modules.emails.schemas import SendEmailRequest
from app.modules.emails.service import EmailService
from tests.fakes import RecordingSender

REQUEST = TypeAdapter(SendEmailRequest).validate_python(
    {
        "template": "verification_code",
        "to": "ada@example.com",
        "data": {"code": "123456", "expires_in_minutes": 10},
    }
)


def _transient() -> EmailDeliveryError:
    return EmailDeliveryError("SMTP delivery failed: timeout", is_transient=True)


def test_deliver_sends_the_rendered_email(
    email_service: EmailService, sender: RecordingSender
) -> None:
    assert email_service.deliver(REQUEST) is True

    (message,) = sender.sent
    assert "123456" in message.text


def test_transient_failures_are_retried(
    email_service: EmailService, sender: RecordingSender
) -> None:
    sender.failures = [_transient(), _transient()]

    assert email_service.deliver(REQUEST) is True

    assert sender.calls == 3


def test_permanent_failure_is_not_retried(
    email_service: EmailService, sender: RecordingSender
) -> None:
    sender.failures = [EmailDeliveryError("SMTP delivery failed: auth", is_transient=False)]

    assert email_service.deliver(REQUEST) is False

    assert sender.calls == 1


def test_gives_up_after_the_configured_attempts_and_never_logs_the_code(
    email_service: EmailService, sender: RecordingSender, caplog: pytest.LogCaptureFixture
) -> None:
    sender.failures = [_transient() for _ in range(5)]

    with caplog.at_level(logging.INFO, logger="app"):
        assert email_service.deliver(REQUEST) is False

    assert sender.calls == 3
    assert "123456" not in caplog.text
    assert "ada@" not in caplog.text  # only the domain is logged
    assert "@example.com" in caplog.text
