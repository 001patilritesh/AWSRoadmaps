"""SMTP adapter (Adapter pattern): Gmail (smtp.gmail.com:587 + STARTTLS + app password),
Mailpit locally, or any provider's SMTP relay."""

import smtplib
import ssl
from email.message import EmailMessage as MimeMessage
from email.utils import make_msgid

from app.adapters.sender import EmailDeliveryError, EmailMessage

# Replies starting with 4 are temporary ("try again later"); 5xx are permanent.
TRANSIENT_REPLY_CLASS = 4
# Failures that retrying cannot fix: wrong credentials, or the address was refused.
PERMANENT_ERRORS = (
    smtplib.SMTPAuthenticationError,
    smtplib.SMTPRecipientsRefused,
    smtplib.SMTPSenderRefused,
    smtplib.SMTPNotSupportedError,
)


class SmtpEmailSender:
    def __init__(
        self,
        *,
        host: str,
        port: int,
        sender: str,
        timeout_seconds: float,
        username: str | None = None,
        password: str | None = None,
        use_starttls: bool = True,
    ) -> None:
        self._host = host
        self._port = port
        self._sender = sender
        self._timeout = timeout_seconds
        self._username = username
        self._password = password
        self._use_starttls = use_starttls

    def send(self, message: EmailMessage) -> None:
        mime = self._to_mime(message)
        try:
            with smtplib.SMTP(self._host, self._port, timeout=self._timeout) as smtp:
                if self._use_starttls:
                    smtp.starttls(context=ssl.create_default_context())
                if self._username and self._password:
                    smtp.login(self._username, self._password)
                smtp.send_message(mime)
        except PERMANENT_ERRORS as exc:
            raise EmailDeliveryError(_describe(exc), is_transient=False) from exc
        except smtplib.SMTPResponseException as exc:
            is_transient = exc.smtp_code // 100 == TRANSIENT_REPLY_CLASS
            raise EmailDeliveryError(_describe(exc), is_transient=is_transient) from exc
        except (OSError, smtplib.SMTPException) as exc:
            raise EmailDeliveryError(_describe(exc), is_transient=True) from exc

    def _to_mime(self, message: EmailMessage) -> MimeMessage:
        mime = MimeMessage()
        mime["From"] = self._sender
        mime["To"] = message.to
        mime["Subject"] = message.subject
        mime["Message-ID"] = make_msgid(domain="awsroadmaps")
        mime.set_content(message.text)
        mime.add_alternative(message.html, subtype="html")
        return mime


def _describe(exc: BaseException) -> str:
    """Error text without message content (which contains one-time codes)."""
    code = getattr(exc, "smtp_code", None)
    return f"SMTP delivery failed: {type(exc).__name__}" + (f" ({code})" if code else "")
