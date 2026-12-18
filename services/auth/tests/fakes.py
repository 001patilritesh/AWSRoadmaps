"""In-memory test doubles that honour the production Protocols (Liskov substitution)."""

import uuid
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from app.adapters.email_service import EmailDeliveryError
from app.core.security.keys import InMemoryKeyStore, SigningKey
from app.modules.one_time_tokens.models import OneTimeToken, TokenPurpose
from app.modules.sessions.models import RefreshToken, Session
from app.modules.users.models import User


@dataclass
class FrozenClock:
    now: datetime = field(default_factory=lambda: datetime(2026, 12, 8, 12, 0, tzinfo=UTC))

    def __call__(self) -> datetime:
        return self.now

    def advance(self, **delta: float) -> None:
        self.now += timedelta(**delta)


class FakeUnitOfWork:
    def __init__(self) -> None:
        self.commits = 0

    def commit(self) -> None:
        self.commits += 1

    def rollback(self) -> None:
        pass


class FakePasswordHasher:
    """Fast, deterministic stand-in for Argon2 that records how it was used."""

    def __init__(self) -> None:
        self.hash_calls = 0
        self.dummy_calls = 0
        self.outdated: set[str] = set()

    def hash(self, password: str) -> str:
        self.hash_calls += 1
        return f"fake${password}"

    def verify(self, password_hash: str, password: str) -> bool:
        return password_hash == f"fake${password}"

    def needs_rehash(self, password_hash: str) -> bool:
        return password_hash in self.outdated

    def verify_dummy(self, password: str) -> None:
        self.dummy_calls += 1


class InMemoryUserRepository:
    def __init__(self, clock: FrozenClock) -> None:
        self.by_id: dict[uuid.UUID, User] = {}
        self._clock = clock

    def get(self, user_id: uuid.UUID) -> User | None:
        return self.by_id.get(user_id)

    def get_by_email(self, email: str) -> User | None:
        return next((u for u in self.by_id.values() if u.email == email), None)

    def add(self, user: User) -> User:
        user.id = user.id or uuid.uuid7()
        user.created_at = user.updated_at = self._clock()
        self.by_id[user.id] = user
        return user


class InMemorySessionRepository:
    def __init__(self) -> None:
        self.sessions: dict[uuid.UUID, Session] = {}
        self.tokens: dict[str, RefreshToken] = {}

    def add_session(self, session: Session) -> Session:
        session.id = session.id or uuid.uuid7()
        session.created_at = session.created_at or session.last_seen_at  # server default
        self.sessions[session.id] = session
        return session

    def get_session(self, session_id: uuid.UUID) -> Session | None:
        return self.sessions.get(session_id)

    def list_active(self, user_id: uuid.UUID, now: datetime) -> Sequence[Session]:
        active = [s for s in self.sessions.values() if s.user_id == user_id and s.is_active_at(now)]
        return sorted(active, key=lambda s: s.last_seen_at, reverse=True)

    def revoke_all(
        self,
        user_id: uuid.UUID,
        now: datetime,
        reason: str,
        *,
        except_session_id: uuid.UUID | None = None,
    ) -> None:
        for s in self.sessions.values():
            if s.user_id == user_id and s.revoked_at is None and s.id != except_session_id:
                s.revoked_at = now
                s.revoked_reason = reason

    def add_refresh_token(self, token: RefreshToken) -> RefreshToken:
        token.id = token.id or uuid.uuid7()
        self.tokens[token.token_hash] = token
        return token

    def get_refresh_token_for_update(self, token_hash: str) -> RefreshToken | None:
        return self.tokens.get(token_hash)


def make_key_store(*kids: str) -> InMemoryKeyStore:
    kids = kids or ("20261208T000000Z-test01",)
    return InMemoryKeyStore([SigningKey(kid, Ed25519PrivateKey.generate()) for kid in kids])


class InMemoryOneTimeTokenRepository:
    def __init__(self) -> None:
        self.tokens: list[OneTimeToken] = []

    def add(self, token: OneTimeToken) -> OneTimeToken:
        token.id = token.id or uuid.uuid7()
        self.tokens.append(token)
        return token

    def get_active_for_update(
        self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime
    ) -> OneTimeToken | None:
        active = [
            t
            for t in self.tokens
            if t.user_id == user_id and t.purpose is purpose and t.used_at is None
            and now < t.expires_at
        ]  # fmt: skip
        return active[-1] if active else None

    def expire_unused(self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime) -> None:
        for token in self.tokens:
            if token.user_id == user_id and token.purpose is purpose and token.used_at is None:
                token.used_at = now


@dataclass(frozen=True)
class SentEmail:
    template: str
    to: str
    data: Mapping[str, object]


class RecordingEmailGateway:
    """`EmailGateway` that keeps requests in memory instead of calling the email service."""

    def __init__(self) -> None:
        self.sent: list[SentEmail] = []
        self.fail = False

    def send(self, template: str, to: str, data: Mapping[str, object]) -> None:
        if self.fail:
            raise EmailDeliveryError("Email service answered 503")
        self.sent.append(SentEmail(template, to, dict(data)))

    def last_to(self, address: str) -> SentEmail:
        return next(m for m in reversed(self.sent) if m.to == address)

    def code_sent_to(self, address: str) -> str:
        code = self.last_to(address).data.get("code")
        assert isinstance(code, str), "the last email to this address carried no code"
        return code
