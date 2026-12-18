"""The `EmailSender` abstraction every delivery adapter implements."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    text: str
    html: str


class EmailDeliveryError(Exception):
    """The message could not be handed to the mail system.

    `is_transient` is true when retrying may succeed (network trouble, 4xx replies) and false
    when it won't (bad credentials, rejected recipient).
    """

    def __init__(self, message: str, *, is_transient: bool) -> None:
        super().__init__(message)
        self.is_transient = is_transient


class EmailSender(Protocol):
    def send(self, message: EmailMessage) -> None:
        """Deliver one message. Raises `EmailDeliveryError` on failure."""
        ...
