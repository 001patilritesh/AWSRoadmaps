import os
import tempfile
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from scripts.generate_signing_key import generate_key

# Tests never touch a real database; a placeholder URL satisfies Settings validation.
# A throwaway signing key lets the app start exactly as in production (keys loaded from disk).
_KEYS_DIR = Path(tempfile.mkdtemp(prefix="auth-test-keys-"))
generate_key(_KEYS_DIR)
os.environ.update(
    {
        "DATABASE_URL": "postgresql+psycopg://test:test@localhost:5432/test",
        "ENVIRONMENT": "test",
        "SIGNING_KEYS_DIR": str(_KEYS_DIR),
        "OTP_SECRET": "test-otp-secret-0123456789abcdef0123",
        "EMAIL_SERVICE_API_KEY": "test-email-key-0123456789abcdef0123",
    }
)

from app.api.rate_limits import get_rate_limiter
from app.core.security.dependencies import get_access_token_service, get_password_hasher
from app.core.security.rate_limit import InMemoryRateLimiter
from app.core.security.tokens import AccessTokenService
from app.main import create_app
from app.modules.account.dependencies import get_account_service
from app.modules.account.mailer import AccountMailer
from app.modules.account.service import AccountPolicy, AccountService
from app.modules.auth.dependencies import get_auth_service
from app.modules.auth.service import AuthPolicy, AuthService
from app.modules.one_time_tokens.service import CodePolicy, OneTimeCodeService
from app.modules.sessions.dependencies import get_session_service
from app.modules.sessions.service import SessionService
from app.modules.users.dependencies import get_user_service
from app.modules.users.service import UserService
from tests.fakes import (
    FakePasswordHasher,
    FakeUnitOfWork,
    FrozenClock,
    InMemoryOneTimeTokenRepository,
    InMemorySessionRepository,
    InMemoryUserRepository,
    RecordingEmailGateway,
    make_key_store,
)

OTP_TTL_MINUTES = 10

ISSUER = "http://auth.test"
AUDIENCE = "awsroadmaps-api"


@pytest.fixture
def clock() -> FrozenClock:
    return FrozenClock()


@pytest.fixture
def users(clock: FrozenClock) -> InMemoryUserRepository:
    return InMemoryUserRepository(clock)


@pytest.fixture
def sessions() -> InMemorySessionRepository:
    return InMemorySessionRepository()


@pytest.fixture
def uow() -> FakeUnitOfWork:
    return FakeUnitOfWork()


@pytest.fixture
def hasher() -> FakePasswordHasher:
    return FakePasswordHasher()


@pytest.fixture
def access_tokens(clock: FrozenClock) -> AccessTokenService:
    return AccessTokenService(
        make_key_store(), issuer=ISSUER, audience=AUDIENCE, ttl_seconds=900, clock=clock
    )


@pytest.fixture
def policy() -> AuthPolicy:
    return AuthPolicy(
        allow_self_registration=True,
        require_email_verification=False,
        password_min_length=12,
        password_max_length=128,
        refresh_idle_ttl=timedelta(days=14),
        session_absolute_ttl=timedelta(days=30),
        refresh_reuse_grace=timedelta(seconds=10),
    )


@pytest.fixture
def outbox() -> RecordingEmailGateway:
    return RecordingEmailGateway()


@pytest.fixture
def mailer(outbox: RecordingEmailGateway) -> AccountMailer:
    return AccountMailer(outbox, code_ttl_minutes=OTP_TTL_MINUTES)


@pytest.fixture
def one_time_repo() -> InMemoryOneTimeTokenRepository:
    return InMemoryOneTimeTokenRepository()


@pytest.fixture
def codes(
    one_time_repo: InMemoryOneTimeTokenRepository, uow: FakeUnitOfWork, clock: FrozenClock
) -> OneTimeCodeService:
    policy = CodePolicy(
        secret=b"test-otp-secret", ttl=timedelta(minutes=OTP_TTL_MINUTES), max_attempts=5
    )
    return OneTimeCodeService(one_time_repo, uow, policy, clock=clock)


@pytest.fixture
def account_policy() -> AccountPolicy:
    return AccountPolicy(password_min_length=12, password_max_length=128)


@pytest.fixture
def account_service(
    users: InMemoryUserRepository,
    sessions: InMemorySessionRepository,
    codes: OneTimeCodeService,
    uow: FakeUnitOfWork,
    hasher: FakePasswordHasher,
    mailer: AccountMailer,
    account_policy: AccountPolicy,
    clock: FrozenClock,
) -> AccountService:
    return AccountService(
        users=users,
        sessions=sessions,
        codes=codes,
        uow=uow,
        hasher=hasher,
        mailer=mailer,
        policy=account_policy,
        clock=clock,
    )


@pytest.fixture
def session_service(
    sessions: InMemorySessionRepository, uow: FakeUnitOfWork, clock: FrozenClock
) -> SessionService:
    return SessionService(sessions, uow, clock=clock)


@pytest.fixture
def auth_service(
    users: InMemoryUserRepository,
    sessions: InMemorySessionRepository,
    uow: FakeUnitOfWork,
    hasher: FakePasswordHasher,
    access_tokens: AccessTokenService,
    policy: AuthPolicy,
    codes: OneTimeCodeService,
    mailer: AccountMailer,
    clock: FrozenClock,
) -> AuthService:
    return AuthService(
        users=users,
        sessions=sessions,
        uow=uow,
        hasher=hasher,
        access_tokens=access_tokens,
        policy=policy,
        codes=codes,
        mailer=mailer,
        clock=clock,
    )


@pytest.fixture
def client(
    auth_service: AuthService,
    users: InMemoryUserRepository,
    uow: FakeUnitOfWork,
    access_tokens: AccessTokenService,
    account_service: AccountService,
    session_service: SessionService,
    hasher: FakePasswordHasher,
    clock: FrozenClock,
) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[get_auth_service] = lambda: auth_service
    app.dependency_overrides[get_user_service] = lambda: UserService(users, uow)
    app.dependency_overrides[get_access_token_service] = lambda: access_tokens
    app.dependency_overrides[get_account_service] = lambda: account_service
    app.dependency_overrides[get_session_service] = lambda: session_service
    app.dependency_overrides[get_password_hasher] = lambda: hasher
    limiter = InMemoryRateLimiter(clock)  # fresh per test, so limits never leak between tests
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    with TestClient(app) as test_client:
        yield test_client
