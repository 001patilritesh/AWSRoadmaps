from dataclasses import replace

import pytest

from app.core.security.tokens import AccessTokenService, hash_opaque_token
from app.modules.auth.errors import (
    INVALID_CREDENTIALS_MESSAGE,
    AccountDisabledError,
    EmailNotVerifiedError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    PasswordPolicyError,
    RefreshTokenSupersededError,
    RegistrationClosedError,
)
from app.modules.auth.service import AuthPolicy, AuthResult, AuthService, ClientInfo
from app.modules.users.models import User
from tests.fakes import (
    FakePasswordHasher,
    FakeUnitOfWork,
    FrozenClock,
    InMemorySessionRepository,
    InMemoryUserRepository,
)

EMAIL = "Ada@Example.com"
PASSWORD = "correct horse battery"
CLIENT = ClientInfo(ip_address="203.0.113.7", user_agent="pytest-browser/1.0")


def _register_and_login(service: AuthService) -> AuthResult:
    service.register(email=EMAIL, password=PASSWORD, full_name="Ada")
    return service.login(email=EMAIL, password=PASSWORD, client=CLIENT)


def _only_user(users: InMemoryUserRepository) -> User:
    (user,) = users.by_id.values()
    return user


def _service_with(auth_service: AuthService, **policy_changes: object) -> AuthService:
    policy: AuthPolicy = auth_service._policy
    auth_service._policy = replace(policy, **policy_changes)  # type: ignore[arg-type]
    return auth_service


# ------------------------------------------------------------------------- register
def test_register_creates_verified_user_with_normalised_email_and_user_role(
    auth_service: AuthService, users: InMemoryUserRepository, uow: FakeUnitOfWork
) -> None:
    auth_service.register(email="  Ada@Example.COM ", password=PASSWORD, full_name="  Ada  ")

    user = _only_user(users)
    assert user.email == "ada@example.com"
    assert user.full_name == "Ada"
    assert user.email_verified
    assert user.role_names == {"user"}
    assert user.password_hash != PASSWORD
    assert uow.commits == 1


def test_register_existing_email_is_silent_and_still_hashes(
    auth_service: AuthService, users: InMemoryUserRepository, hasher: FakePasswordHasher
) -> None:
    auth_service.register(email=EMAIL, password=PASSWORD, full_name=None)

    auth_service.register(email=EMAIL.upper(), password="another long password", full_name=None)

    assert len(users.by_id) == 1
    assert hasher.hash_calls == 2  # same work on both paths: no timing difference


def test_register_rejects_short_password(auth_service: AuthService) -> None:
    with pytest.raises(PasswordPolicyError, match="at least 12"):
        auth_service.register(email=EMAIL, password="short", full_name=None)


def test_register_when_closed_raises(auth_service: AuthService) -> None:
    service = _service_with(auth_service, allow_self_registration=False)

    with pytest.raises(RegistrationClosedError):
        service.register(email=EMAIL, password=PASSWORD, full_name=None)


# ---------------------------------------------------------------------------- login
def test_login_returns_verifiable_access_token_and_records_session(
    auth_service: AuthService,
    access_tokens: AccessTokenService,
    sessions: InMemorySessionRepository,
    clock: FrozenClock,
) -> None:
    result = _register_and_login(auth_service)

    claims = access_tokens.verify(result.access.token)
    assert claims.user_id == result.user.id
    assert claims.roles == {"user"}
    assert claims.email_verified
    (session,) = sessions.sessions.values()
    assert claims.session_id == session.id
    assert session.ip_address == CLIENT.ip_address
    assert session.user_agent == CLIENT.user_agent
    assert result.refresh_expires_in == 14 * 24 * 3600
    assert hash_opaque_token(result.refresh_token) in sessions.tokens
    assert result.user.last_login_at == clock.now


def test_login_wrong_password_is_generic(auth_service: AuthService) -> None:
    auth_service.register(email=EMAIL, password=PASSWORD, full_name=None)

    with pytest.raises(InvalidCredentialsError) as exc:
        auth_service.login(email=EMAIL, password="wrong password!!", client=CLIENT)

    assert exc.value.message == INVALID_CREDENTIALS_MESSAGE


def test_login_unknown_email_is_generic_and_burns_a_dummy_hash(
    auth_service: AuthService, hasher: FakePasswordHasher
) -> None:
    with pytest.raises(InvalidCredentialsError) as exc:
        auth_service.login(email="nobody@example.com", password=PASSWORD, client=CLIENT)

    assert exc.value.message == INVALID_CREDENTIALS_MESSAGE
    assert hasher.dummy_calls == 1


def test_login_oversized_password_is_rejected_without_hashing(
    auth_service: AuthService, hasher: FakePasswordHasher
) -> None:
    with pytest.raises(InvalidCredentialsError):
        auth_service.login(email=EMAIL, password="x" * 129, client=CLIENT)

    assert hasher.dummy_calls == 0


def test_disabled_account_is_revealed_only_after_correct_password(
    auth_service: AuthService, users: InMemoryUserRepository
) -> None:
    auth_service.register(email=EMAIL, password=PASSWORD, full_name=None)
    _only_user(users).is_active = False

    with pytest.raises(InvalidCredentialsError):
        auth_service.login(email=EMAIL, password="wrong password!!", client=CLIENT)
    with pytest.raises(AccountDisabledError):
        auth_service.login(email=EMAIL, password=PASSWORD, client=CLIENT)


def test_login_requires_verified_email_when_policy_says_so(
    auth_service: AuthService, users: InMemoryUserRepository
) -> None:
    service = _service_with(auth_service, require_email_verification=True)
    service.register(email=EMAIL, password=PASSWORD, full_name=None)

    assert not _only_user(users).email_verified
    with pytest.raises(EmailNotVerifiedError):
        service.login(email=EMAIL, password=PASSWORD, client=CLIENT)


def test_login_upgrades_outdated_password_hash(
    auth_service: AuthService, users: InMemoryUserRepository, hasher: FakePasswordHasher
) -> None:
    auth_service.register(email=EMAIL, password=PASSWORD, full_name=None)
    user = _only_user(users)
    hasher.outdated.add(user.password_hash)
    calls_before = hasher.hash_calls

    auth_service.login(email=EMAIL, password=PASSWORD, client=CLIENT)

    assert hasher.hash_calls == calls_before + 1


# -------------------------------------------------------------------------- refresh
def test_refresh_rotates_the_token(
    auth_service: AuthService, sessions: InMemorySessionRepository, clock: FrozenClock
) -> None:
    first = _register_and_login(auth_service)
    clock.advance(minutes=20)

    second = auth_service.refresh(refresh_token=first.refresh_token)

    assert second.refresh_token != first.refresh_token
    old = sessions.tokens[hash_opaque_token(first.refresh_token)]
    new = sessions.tokens[hash_opaque_token(second.refresh_token)]
    assert old.used_at == clock.now
    assert old.replaced_by_id == new.id
    assert auth_service.refresh(refresh_token=second.refresh_token).user.id == first.user.id


def test_refresh_reuse_after_grace_revokes_the_whole_session(
    auth_service: AuthService, sessions: InMemorySessionRepository, clock: FrozenClock
) -> None:
    first = _register_and_login(auth_service)
    second = auth_service.refresh(refresh_token=first.refresh_token)
    clock.advance(seconds=11)

    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=first.refresh_token)  # attacker replays stolen token

    (session,) = sessions.sessions.values()
    assert session.revoked_reason == "refresh_token_reuse"
    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=second.refresh_token)  # legit holder is logged out too


def test_refresh_reuse_within_grace_is_a_benign_race(
    auth_service: AuthService, sessions: InMemorySessionRepository, clock: FrozenClock
) -> None:
    first = _register_and_login(auth_service)
    second = auth_service.refresh(refresh_token=first.refresh_token)
    clock.advance(seconds=5)

    with pytest.raises(RefreshTokenSupersededError):
        auth_service.refresh(refresh_token=first.refresh_token)

    (session,) = sessions.sessions.values()
    assert session.revoked_at is None
    auth_service.refresh(refresh_token=second.refresh_token)


def test_refresh_after_idle_timeout_fails(auth_service: AuthService, clock: FrozenClock) -> None:
    first = _register_and_login(auth_service)
    clock.advance(days=14)

    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=first.refresh_token)


def test_session_absolute_lifetime_caps_refreshing(
    auth_service: AuthService, clock: FrozenClock
) -> None:
    result = _register_and_login(auth_service)
    for _ in range(2):  # keep refreshing every 10 days: the 14-day idle timeout never hits...
        clock.advance(days=10)
        result = auth_service.refresh(refresh_token=result.refresh_token)

    # ...but the last token is capped at the session's 30-day absolute end (day 20 + 10 days)
    assert result.refresh_expires_in == 10 * 24 * 3600
    clock.advance(days=10)
    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=result.refresh_token)


def test_refresh_unknown_token_fails(auth_service: AuthService) -> None:
    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token="not-a-real-token-but-long-enough")


def test_refresh_for_disabled_user_fails(
    auth_service: AuthService, users: InMemoryUserRepository
) -> None:
    first = _register_and_login(auth_service)
    _only_user(users).is_active = False

    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=first.refresh_token)


# --------------------------------------------------------------------------- logout
def test_logout_revokes_session_and_is_idempotent(
    auth_service: AuthService, sessions: InMemorySessionRepository
) -> None:
    result = _register_and_login(auth_service)

    auth_service.logout(refresh_token=result.refresh_token)
    auth_service.logout(refresh_token=result.refresh_token)
    auth_service.logout(refresh_token="unknown-token-is-fine-too")

    (session,) = sessions.sessions.values()
    assert session.revoked_reason == "logout"
    with pytest.raises(InvalidRefreshTokenError):
        auth_service.refresh(refresh_token=result.refresh_token)
