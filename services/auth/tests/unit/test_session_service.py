import uuid

import pytest

from app.core.errors import NotFoundError, UnauthorizedError
from app.modules.auth.service import AuthService, ClientInfo
from app.modules.sessions.service import SessionService
from app.modules.users.models import User
from tests.fakes import FrozenClock, InMemorySessionRepository, InMemoryUserRepository

PASSWORD = "correct horse battery"


def _sign_in(auth: AuthService, email: str, agent: str) -> None:
    auth.login(email=email, password=PASSWORD, client=ClientInfo("198.51.100.1", agent))


@pytest.fixture
def ada(auth_service: AuthService, users: InMemoryUserRepository) -> User:
    auth_service.register(email="ada@example.com", password=PASSWORD, full_name=None)
    return next(iter(users.by_id.values()))


@pytest.fixture
def two_sessions(
    auth_service: AuthService, ada: User, sessions: InMemorySessionRepository, clock: FrozenClock
) -> tuple[uuid.UUID, uuid.UUID]:
    _sign_in(auth_service, ada.email, "laptop")
    clock.advance(minutes=1)
    _sign_in(auth_service, ada.email, "phone")
    laptop, phone = sessions.sessions
    return laptop, phone


def test_list_sessions_marks_the_current_one_newest_first(
    session_service: SessionService, ada: User, two_sessions: tuple[uuid.UUID, uuid.UUID]
) -> None:
    laptop, phone = two_sessions

    infos = session_service.list_sessions(ada.id, laptop)

    assert [i.session.id for i in infos] == [phone, laptop]
    assert [i.is_current for i in infos] == [False, True]


def test_revoke_session_ends_only_that_session(
    session_service: SessionService,
    ada: User,
    two_sessions: tuple[uuid.UUID, uuid.UUID],
    sessions: InMemorySessionRepository,
) -> None:
    laptop, phone = two_sessions

    session_service.revoke_session(ada.id, laptop, phone)

    assert sessions.sessions[phone].revoked_reason == "revoked_by_user"
    assert [i.session.id for i in session_service.list_sessions(ada.id, laptop)] == [laptop]


def test_cannot_revoke_another_users_session(
    session_service: SessionService,
    auth_service: AuthService,
    ada: User,
    two_sessions: tuple[uuid.UUID, uuid.UUID],
    sessions: InMemorySessionRepository,
) -> None:
    auth_service.register(email="eve@example.com", password=PASSWORD, full_name=None)
    _sign_in(auth_service, "eve@example.com", "eve")
    eve_session = list(sessions.sessions.values())[-1]
    laptop, _ = two_sessions

    with pytest.raises(NotFoundError):
        session_service.revoke_session(ada.id, laptop, eve_session.id)

    assert eve_session.revoked_at is None


def test_logout_all_revokes_every_session_including_this_one(
    session_service: SessionService,
    ada: User,
    two_sessions: tuple[uuid.UUID, uuid.UUID],
    sessions: InMemorySessionRepository,
) -> None:
    laptop, _ = two_sessions

    session_service.logout_all(ada.id, laptop)

    assert all(s.revoked_reason == "logout_all" for s in sessions.sessions.values())
    with pytest.raises(UnauthorizedError):
        session_service.list_sessions(ada.id, laptop)
