"""Development/test adapter: writes the message to the log instead of sending it.

Emails contain one-time codes, so this adapter is refused in production (see `build_sender`).
"""

import logging

from app.adapters.sender import EmailMessage

logger = logging.getLogger(__name__)


class ConsoleEmailSender:
    def send(self, message: EmailMessage) -> None:
        logger.info(
            "Email (console backend, not sent)\nTo: %s\nSubject: %s\n\n%s",
            message.to,
            message.subject,
            message.text,
        )
