"""Email delivery use case: render the template, then send with retries.

`deliver` runs after the HTTP response (FastAPI background task), so callers get a fast,
uniform `202` whatever happens at the mail server, and their response timing can't reveal
whether an email was actually sent. Failures are logged; nothing is persisted (stateless).
"""

import logging
from dataclasses import dataclass

from tenacity import (
    Retrying,
    retry_if_exception,
    stop_after_attempt,
    wait_exponential,
)

from app.adapters.sender import EmailDeliveryError, EmailSender
from app.modules.emails.schemas import SendEmailRequest
from app.modules.emails.templates import RenderContext, render

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class DeliveryPolicy:
    attempts: int
    max_wait_seconds: float


def _is_transient(exc: BaseException) -> bool:
    return isinstance(exc, EmailDeliveryError) and exc.is_transient


class EmailService:
    def __init__(self, sender: EmailSender, ctx: RenderContext, policy: DeliveryPolicy) -> None:
        self._sender = sender
        self._ctx = ctx
        self._policy = policy

    def deliver(self, request: SendEmailRequest) -> bool:
        """Send one email (Retry pattern for transient failures). Returns whether it was sent."""
        message = render(request, self._ctx)
        retrying = Retrying(
            stop=stop_after_attempt(self._policy.attempts),
            wait=wait_exponential(multiplier=0.5, max=self._policy.max_wait_seconds),
            retry=retry_if_exception(_is_transient),
            reraise=True,
        )
        domain = request.to.rpartition("@")[2]  # log the domain only: addresses are personal data
        try:
            retrying(self._sender.send, message)
        except EmailDeliveryError as exc:
            logger.error("Could not send %s email to @%s: %s", request.template, domain, exc)
            return False
        logger.info("Sent %s email to @%s", request.template, domain)
        return True
