"""Asks the email service to send account emails. Called only after the unit of work has
committed, so an email never carries a code that was rolled back. Delivery failures are logged,
not raised: the change already happened, and the user can always request a new code."""

import logging
from collections.abc import Mapping

from app.adapters.email_service import EmailDeliveryError, EmailGateway
from app.modules.users.models import User

logger = logging.getLogger(__name__)


class AccountMailer:
    def __init__(self, gateway: EmailGateway, code_ttl_minutes: int) -> None:
        self._gateway = gateway
        self._code_ttl_minutes = code_ttl_minutes

    def _send(self, template: str, to: str, data: Mapping[str, object]) -> None:
        try:
            self._gateway.send(template, to, data)
        except EmailDeliveryError:
            # Never log the data: it contains one-time codes.
            logger.exception("Could not request a %s email", template)

    def _code(self, template: str, to: str, user: User, code: str) -> None:
        data = {"name": user.full_name, "code": code, "expires_in_minutes": self._code_ttl_minutes}
        self._send(template, to, data)

    def send_verification_code(self, user: User, code: str) -> None:
        self._code("verification_code", user.email, user, code)

    def send_password_reset_code(self, user: User, code: str) -> None:
        self._code("password_reset_code", user.email, user, code)

    def send_email_change_code(self, user: User, new_email: str, code: str) -> None:
        self._code("email_change_code", new_email, user, code)

    def send_existing_account_notice(self, user: User) -> None:
        self._send("existing_account", user.email, {"name": user.full_name})

    def send_password_changed(self, user: User) -> None:
        self._send("password_changed", user.email, {"name": user.full_name})

    def send_email_changed(self, old_email: str, user: User) -> None:
        self._send("email_changed", old_email, {"name": user.full_name, "new_email": user.email})

    def send_account_deleted(self, email: str, name: str | None) -> None:
        self._send("account_deleted", email, {"name": name})
