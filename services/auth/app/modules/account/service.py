"""Account lifecycle use cases (Facade over users, sessions, one-time codes and email).

Security rules (docs/plans/auth-service.md §3):
- unauthenticated requests (resend verification, forgot password) return nothing, and code
  checks fail identically for unknown emails, so responses never reveal whether an account exists;
- codes are 6 digits, single-use, purpose-bound, short-lived, with few allowed guesses, and a new
  code supersedes older ones;
- a password reset or change signs out other sessions; sensitive changes need the current
  password and a still-active session; account deletion removes personal data.
"""

import uuid
from dataclasses import dataclass
from typing import Protocol

from app.core.clock import Clock, utc_now
from app.core.security.passwords import PasswordHasher
from app.core.unit_of_work import UnitOfWork
from app.modules.account.errors import EmailInUseError, IncorrectPasswordError, SameEmailError
from app.modules.account.mailer import AccountMailer
from app.modules.auth.password_policy import check_password_policy
from app.modules.one_time_tokens.models import TokenPurpose
from app.modules.one_time_tokens.service import InvalidOneTimeCodeError, OneTimeCodeService
from app.modules.sessions.repository import SessionRepository
from app.modules.sessions.service import require_active_session
from app.modules.users.models import User
from app.modules.users.repository import UserRepository, normalize_email

# Never a valid Argon2 hash, so nothing can ever verify against a deleted account.
UNUSABLE_PASSWORD_HASH = "!deleted"


class UserDataEraser(Protocol):
    """Removes data another feature keeps for a user (e.g. roadmap progress) on deletion."""

    def erase(self, user_id: uuid.UUID) -> None: ...


@dataclass(frozen=True)
class AccountPolicy:
    password_min_length: int
    password_max_length: int


class AccountService:
    def __init__(
        self,
        *,
        users: UserRepository,
        sessions: SessionRepository,
        codes: OneTimeCodeService,
        uow: UnitOfWork,
        hasher: PasswordHasher,
        mailer: AccountMailer,
        policy: AccountPolicy,
        erasers: tuple[UserDataEraser, ...] = (),
        clock: Clock = utc_now,
    ) -> None:
        self._users = users
        self._sessions = sessions
        self._codes = codes
        self._uow = uow
        self._hasher = hasher
        self._mailer = mailer
        self._policy = policy
        self._erasers = erasers
        self._clock = clock

    # ----------------------------------------------------------- email verification
    def resend_verification(self, email: str) -> None:
        user = self._users.get_by_email(normalize_email(email))
        if user is None or not user.is_active or user.email_verified:
            return
        code = self._codes.issue(user, TokenPurpose.VERIFY_EMAIL)
        self._uow.commit()
        self._mailer.send_verification_code(user, code)

    def verify_email(self, email: str, code: str) -> None:
        user = self._users.get_by_email(normalize_email(email))
        self._codes.verify(user, TokenPurpose.VERIFY_EMAIL, code)
        assert user is not None  # verify() fails for unknown users
        if user.email_verified_at is None:
            user.email_verified_at = self._clock()
        self._uow.commit()

    # ------------------------------------------------------------- password reset
    def forgot_password(self, email: str) -> None:
        user = self._users.get_by_email(normalize_email(email))
        if user is None or not user.is_active:
            return
        code = self._codes.issue(user, TokenPurpose.RESET_PASSWORD)
        self._uow.commit()
        self._mailer.send_password_reset_code(user, code)

    def reset_password(self, email: str, code: str, new_password: str) -> None:
        self._check_password(new_password)  # before the code check, so a weak choice keeps it
        user = self._users.get_by_email(normalize_email(email))
        self._codes.verify(user, TokenPurpose.RESET_PASSWORD, code)
        assert user is not None  # verify() fails for unknown users
        now = self._clock()
        user.password_hash = self._hasher.hash(new_password)
        if user.email_verified_at is None:
            user.email_verified_at = now  # the code proved they own the inbox
        self._sessions.revoke_all(user.id, now, "password_reset")
        self._uow.commit()
        self._mailer.send_password_changed(user)

    # ----------------------------------------------------------- signed-in changes
    def change_password(
        self,
        user_id: uuid.UUID,
        session_id: uuid.UUID,
        *,
        current_password: str,
        new_password: str,
    ) -> None:
        user = self._authorised_user(user_id, session_id, current_password)
        self._check_password(new_password)
        user.password_hash = self._hasher.hash(new_password)
        self._sessions.revoke_all(
            user.id, self._clock(), "password_change", except_session_id=session_id
        )
        self._codes.revoke_all(user, TokenPurpose.RESET_PASSWORD)
        self._uow.commit()
        self._mailer.send_password_changed(user)

    def request_email_change(
        self, user_id: uuid.UUID, session_id: uuid.UUID, *, password: str, new_email: str
    ) -> None:
        """Sends a code to the new address. If the address is taken, nothing is sent and the
        response is the same, so this can't be used to discover accounts."""
        user = self._authorised_user(user_id, session_id, password)
        new_email = normalize_email(new_email)
        if new_email == user.email:
            raise SameEmailError()
        if self._users.get_by_email(new_email) is not None:
            return
        code = self._codes.issue(user, TokenPurpose.CHANGE_EMAIL, new_email=new_email)
        self._uow.commit()
        self._mailer.send_email_change_code(user, new_email, code)

    def confirm_email_change(self, user_id: uuid.UUID, session_id: uuid.UUID, code: str) -> User:
        user = require_active_session(self._sessions, user_id, session_id, self._clock).user
        new_email = self._codes.verify(user, TokenPurpose.CHANGE_EMAIL, code).new_email
        if new_email is None:
            raise InvalidOneTimeCodeError()
        if self._users.get_by_email(new_email) is not None:
            raise EmailInUseError()  # taken since the code was sent; rollback keeps the code
        old_email = user.email
        user.email = new_email
        user.email_verified_at = self._clock()
        self._uow.commit()
        self._mailer.send_email_changed(old_email, user)
        return user

    def delete_account(self, user_id: uuid.UUID, session_id: uuid.UUID, *, password: str) -> None:
        """Soft delete: the row stays for referential integrity, personal data is removed, the
        email is freed for a new sign-up, and every session and pending code stops working."""
        user = self._authorised_user(user_id, session_id, password)
        now = self._clock()
        email, name = user.email, user.full_name
        user.deleted_at = now
        user.is_active = False
        user.email = f"deleted-{user.id}@deleted.invalid"
        user.full_name = None
        user.password_hash = UNUSABLE_PASSWORD_HASH
        self._sessions.revoke_all(user.id, now, "account_deleted")
        for purpose in TokenPurpose:
            self._codes.revoke_all(user, purpose)
        for eraser in self._erasers:
            eraser.erase(user.id)
        self._uow.commit()
        self._mailer.send_account_deleted(email, name)

    # ---------------------------------------------------------------------- helpers
    def _authorised_user(self, user_id: uuid.UUID, session_id: uuid.UUID, password: str) -> User:
        user = require_active_session(self._sessions, user_id, session_id, self._clock).user
        if len(password) > self._policy.password_max_length or not self._hasher.verify(
            user.password_hash, password
        ):
            raise IncorrectPasswordError()
        return user

    def _check_password(self, password: str) -> None:
        check_password_policy(
            password,
            min_length=self._policy.password_min_length,
            max_length=self._policy.password_max_length,
        )
