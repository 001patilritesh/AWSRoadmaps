"""Authentication use cases (Facade over users, sessions, password hashing and token issuing).

Security rules implemented here (docs/plans/auth-service.md §3):
- generic credential errors + dummy hashing for unknown emails (no account enumeration by
  message or timing); account state is only revealed after the password is proven;
- refresh tokens are single-use: rotation on every refresh, and reuse of an already-used token
  revokes the whole session (token theft detection), except within a short grace window that
  covers legitimate concurrent refreshes from several tabs;
- sessions have an idle lifetime (per refresh token) and an absolute lifetime.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.core.clock import Clock, utc_now
from app.core.security.passwords import PasswordHasher
from app.core.security.tokens import (
    AccessTokenService,
    IssuedToken,
    hash_opaque_token,
    new_opaque_token,
)
from app.core.unit_of_work import UnitOfWork
from app.modules.account.mailer import AccountMailer
from app.modules.auth.errors import (
    AccountDisabledError,
    EmailNotVerifiedError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    RefreshTokenSupersededError,
    RegistrationClosedError,
)
from app.modules.auth.password_policy import check_password_policy
from app.modules.one_time_tokens.models import TokenPurpose
from app.modules.one_time_tokens.service import OneTimeCodeService
from app.modules.sessions.models import RefreshToken, Session
from app.modules.sessions.repository import SessionRepository
from app.modules.users.models import Role, User, UserRole
from app.modules.users.repository import UserRepository, normalize_email

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AuthPolicy:
    allow_self_registration: bool
    require_email_verification: bool
    password_min_length: int
    password_max_length: int
    refresh_idle_ttl: timedelta
    session_absolute_ttl: timedelta
    refresh_reuse_grace: timedelta


@dataclass(frozen=True)
class ClientInfo:
    ip_address: str | None
    user_agent: str | None


@dataclass(frozen=True)
class AuthResult:
    access: IssuedToken
    refresh_token: str
    refresh_expires_at: datetime
    refresh_expires_in: int
    user: User


class AuthService:
    def __init__(
        self,
        *,
        users: UserRepository,
        sessions: SessionRepository,
        uow: UnitOfWork,
        hasher: PasswordHasher,
        access_tokens: AccessTokenService,
        policy: AuthPolicy,
        codes: OneTimeCodeService,
        mailer: AccountMailer,
        clock: Clock = utc_now,
    ) -> None:
        self._codes = codes
        self._mailer = mailer
        self._users = users
        self._sessions = sessions
        self._uow = uow
        self._hasher = hasher
        self._access_tokens = access_tokens
        self._policy = policy
        self._clock = clock

    # ------------------------------------------------------------------ register
    def register(self, *, email: str, password: str, full_name: str | None) -> None:
        """Create an account and email a verification code. Returns nothing, so the API
        response is identical whether or not the email was already registered; an existing
        owner gets a notice email instead (no account enumeration by response or by silence)."""
        if not self._policy.allow_self_registration:
            raise RegistrationClosedError()
        self._check_password_policy(password)
        email = normalize_email(email)
        # Hash before the existence check so both paths take the same time.
        password_hash = self._hasher.hash(password)
        existing = self._users.get_by_email(email)
        if existing is not None:
            logger.info("Registration attempted for an existing account")
            if existing.is_active:
                self._mailer.send_existing_account_notice(existing)
            return
        now = self._clock()
        user = User(
            email=email,
            full_name=_clean_name(full_name),
            password_hash=password_hash,
            email_verified_at=None if self._policy.require_email_verification else now,
            is_active=True,
            roles=[UserRole(role=Role.USER)],
        )
        self._users.add(user)
        if not self._policy.require_email_verification:
            self._uow.commit()
            return
        code = self._codes.issue(user, TokenPurpose.VERIFY_EMAIL)
        self._uow.commit()
        self._mailer.send_verification_code(user, code)

    # --------------------------------------------------------------------- login
    def login(self, *, email: str, password: str, client: ClientInfo) -> AuthResult:
        if len(password) > self._policy.password_max_length:
            raise InvalidCredentialsError()  # never hash oversized input
        user = self._users.get_by_email(normalize_email(email))
        if user is None:
            self._hasher.verify_dummy(password)
            raise InvalidCredentialsError()
        if not self._hasher.verify(user.password_hash, password):
            raise InvalidCredentialsError()
        # The password is proven from here on, so revealing account state is safe.
        if not user.is_active:
            raise AccountDisabledError()
        if self._policy.require_email_verification and not user.email_verified:
            raise EmailNotVerifiedError()

        now = self._clock()
        if self._hasher.needs_rehash(user.password_hash):
            user.password_hash = self._hasher.hash(password)
        user.last_login_at = now
        session = self._sessions.add_session(
            Session(
                user_id=user.id,
                user=user,
                user_agent=(client.user_agent or "")[:512] or None,
                ip_address=client.ip_address,
                last_seen_at=now,
                expires_at=now + self._policy.session_absolute_ttl,
            )
        )
        raw_refresh, refresh_row = self._new_refresh_token(session, now)
        self._uow.commit()
        return self._result(user, session, raw_refresh, refresh_row)

    # ------------------------------------------------------------------- refresh
    def refresh(self, *, refresh_token: str) -> AuthResult:
        now = self._clock()
        current = self._sessions.get_refresh_token_for_update(hash_opaque_token(refresh_token))
        if current is None:
            raise InvalidRefreshTokenError()
        session = current.session

        if current.used_at is not None:
            if now - current.used_at <= self._policy.refresh_reuse_grace:
                raise RefreshTokenSupersededError()
            # A rotated-out token came back: assume it was stolen and kill the session.
            if session.revoked_at is None:
                session.revoked_at = now
                session.revoked_reason = "refresh_token_reuse"
                self._uow.commit()
                logger.warning(
                    "Refresh token reuse detected; session %s revoked (user %s)",
                    session.id,
                    session.user_id,
                )
            raise InvalidRefreshTokenError()

        user = session.user
        if not session.is_active_at(now) or now >= current.expires_at or not user.is_active:
            raise InvalidRefreshTokenError()

        raw_refresh, next_row = self._new_refresh_token(session, now)
        current.used_at = now
        current.replaced_by_id = next_row.id
        session.last_seen_at = now
        self._uow.commit()
        return self._result(user, session, raw_refresh, next_row)

    # -------------------------------------------------------------------- logout
    def logout(self, *, refresh_token: str) -> None:
        """Revoke the session that owns this refresh token. Idempotent: unknown, used or
        already-revoked tokens are ignored so logout always succeeds for the client."""
        token = self._sessions.get_refresh_token_for_update(hash_opaque_token(refresh_token))
        if token is None or token.session.revoked_at is not None:
            return
        token.session.revoked_at = self._clock()
        token.session.revoked_reason = "logout"
        self._uow.commit()

    # ------------------------------------------------------------------- helpers
    def _check_password_policy(self, password: str) -> None:
        check_password_policy(
            password,
            min_length=self._policy.password_min_length,
            max_length=self._policy.password_max_length,
        )

    def _new_refresh_token(self, session: Session, now: datetime) -> tuple[str, RefreshToken]:
        raw = new_opaque_token()
        expires_at = min(now + self._policy.refresh_idle_ttl, session.expires_at)
        row = self._sessions.add_refresh_token(
            RefreshToken(
                session_id=session.id,
                session=session,
                token_hash=hash_opaque_token(raw),
                expires_at=expires_at,
            )
        )
        return raw, row

    def _result(self, user: User, session: Session, raw: str, row: RefreshToken) -> AuthResult:
        access = self._access_tokens.issue(
            user_id=user.id,
            session_id=session.id,
            roles=user.role_names,
            email_verified=user.email_verified,
        )
        refresh_expires_in = max(int((row.expires_at - self._clock()).total_seconds()), 0)
        return AuthResult(access, raw, row.expires_at, refresh_expires_in, user)


def _clean_name(name: str | None) -> str | None:
    cleaned = (name or "").strip()
    return cleaned or None
