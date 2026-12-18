"""Session management use cases: list my devices, revoke one, log out everywhere.

Revoking a session stops it from refreshing; access tokens already issued for it expire on their
own within their short lifetime (15 min), which is the accepted trade-off of stateless JWTs.
"""

import uuid
from dataclasses import dataclass

from app.core.clock import Clock, utc_now
from app.core.errors import NotFoundError, UnauthorizedError
from app.core.unit_of_work import UnitOfWork
from app.modules.sessions.models import Session
from app.modules.sessions.repository import SessionRepository


def require_active_session(
    sessions: SessionRepository, user_id: uuid.UUID, session_id: uuid.UUID, clock: Clock
) -> Session:
    """The caller's own session, still active. Sensitive account actions use this so a token
    from a revoked session (e.g. after "log out everywhere") can't be used for them."""
    session = sessions.get_session(session_id)
    if (
        session is None
        or session.user_id != user_id
        or not session.is_active_at(clock())
        or not session.user.is_active
    ):
        raise UnauthorizedError("Not authenticated")
    return session


@dataclass(frozen=True)
class SessionInfo:
    session: Session
    is_current: bool


class SessionService:
    def __init__(
        self, sessions: SessionRepository, uow: UnitOfWork, clock: Clock = utc_now
    ) -> None:
        self._sessions = sessions
        self._uow = uow
        self._clock = clock

    def list_sessions(self, user_id: uuid.UUID, current_session_id: uuid.UUID) -> list[SessionInfo]:
        require_active_session(self._sessions, user_id, current_session_id, self._clock)
        return [
            SessionInfo(s, is_current=s.id == current_session_id)
            for s in self._sessions.list_active(user_id, self._clock())
        ]

    def revoke_session(
        self, user_id: uuid.UUID, current_session_id: uuid.UUID, session_id: uuid.UUID
    ) -> None:
        require_active_session(self._sessions, user_id, current_session_id, self._clock)
        target = self._sessions.get_session(session_id)
        if target is None or target.user_id != user_id or target.revoked_at is not None:
            raise NotFoundError("Session not found")
        target.revoked_at = self._clock()
        target.revoked_reason = "revoked_by_user"
        self._uow.commit()

    def logout_all(self, user_id: uuid.UUID, current_session_id: uuid.UUID) -> None:
        require_active_session(self._sessions, user_id, current_session_id, self._clock)
        self._sessions.revoke_all(user_id, self._clock(), "logout_all")
        self._uow.commit()
