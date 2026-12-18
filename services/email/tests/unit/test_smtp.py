"""The SMTP adapter against a real SMTP server running in-process (aiosmtpd)."""

import socket
from collections.abc import Iterator
from email import message_from_bytes
from typing import Any

import pytest
from aiosmtpd.controller import Controller

from app.adapters.sender import EmailDeliveryError, EmailMessage
from app.adapters.smtp import SmtpEmailSender

MESSAGE = EmailMessage("ada@example.com", "Your code", "code 123456", "<p>code 123456</p>")


class CapturingHandler:
    def __init__(self) -> None:
        self.envelopes: list[Any] = []

    async def handle_DATA(self, server: Any, session: Any, envelope: Any) -> str:  # noqa: N802
        self.envelopes.append(envelope)
        return "250 Message accepted"


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])  # released on exit, so it's free for the next user


@pytest.fixture
def smtp_server() -> Iterator[tuple[CapturingHandler, int]]:
    handler = CapturingHandler()
    port = _free_port()  # aiosmtpd can't report an OS-chosen port 0 on every platform
    controller = Controller(handler, hostname="127.0.0.1", port=port)
    controller.start()
    try:
        yield handler, port
    finally:
        controller.stop()


def _sender(port: int) -> SmtpEmailSender:
    return SmtpEmailSender(
        host="127.0.0.1",
        port=port,
        sender="AWS Roadmaps <noreply@example.com>",
        timeout_seconds=5,
        use_starttls=False,  # the test server speaks plain SMTP
    )


def test_smtp_sender_delivers_text_and_html(smtp_server: tuple[CapturingHandler, int]) -> None:
    handler, port = smtp_server

    _sender(port).send(MESSAGE)

    (envelope,) = handler.envelopes
    assert envelope.rcpt_tos == ["ada@example.com"]
    parsed = message_from_bytes(envelope.content)
    assert parsed["Subject"] == "Your code"
    types = {part.get_content_type() for part in parsed.walk()}
    assert {"text/plain", "text/html"} <= types


def test_unreachable_server_is_a_transient_error_without_message_content() -> None:
    port = _free_port()  # nothing listens there

    with pytest.raises(EmailDeliveryError) as excinfo:
        _sender(port).send(MESSAGE)

    assert excinfo.value.is_transient
    assert "123456" not in str(excinfo.value)
