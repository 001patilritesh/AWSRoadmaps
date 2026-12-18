"""Test doubles that honour the production Protocols (Liskov substitution)."""

from app.adapters.sender import EmailDeliveryError, EmailMessage


class RecordingSender:
    """`EmailSender` that keeps messages in memory and can fail on demand."""

    def __init__(self) -> None:
        self.sent: list[EmailMessage] = []
        self.calls = 0
        # Each queued error is raised by one call, in order; then sending succeeds.
        self.failures: list[EmailDeliveryError] = []

    def send(self, message: EmailMessage) -> None:
        self.calls += 1
        if self.failures:
            raise self.failures.pop(0)
        self.sent.append(message)
