"""Data access for sessions and refresh tokens (Repository pattern). Never commits."""

import uuid
from collections.abc import Sequence
from datetime import datetime
from typing import Protocol

from sqlalchemy import select, update
from sqlalchemy.orm import Session as DbSession

from app.modules.sessions.models import RefreshToken, Session


class SessionRepository(Protocol):
    def add_session(self, session: Session) -> Session: ...

    def get_session(self, session_id: uuid.UUID) -> Session | None: ...

    def list_active(self, user_id: uuid.UUID, now: datetime) -> Sequence[Session]:
        """Unrevoked, unexpired sessions of a user, most recently used first."""
        ...

    def revoke_all(
        self,
        user_id: uuid.UUID,
        now: datetime,
        reason: str,
        *,
        except_session_id: uuid.UUID | None = None,
    ) -> None: ...

    def add_refresh_token(self, token: RefreshToken) -> RefreshToken: ...

    def get_refresh_token_for_update(self, token_hash: str) -> RefreshToken | None:
        """Load a refresh token with its session and user, locking the token row so two
        concurrent refreshes of the same token are serialised (one wins, one sees reuse)."""
        ...


class SqlAlchemySessionRepository:
    def __init__(self, db: DbSession) -> None:
        self._db = db

    def add_session(self, session: Session) -> Session:
        self._db.add(session)
        self._db.flush()
        return session

    def get_session(self, session_id: uuid.UUID) -> Session | None:
        return self._db.get(Session, session_id)

    def list_active(self, user_id: uuid.UUID, now: datetime) -> Sequence[Session]:
        stmt = (
            select(Session)
            .where(
                Session.user_id == user_id,
                Session.revoked_at.is_(None),
                Session.expires_at > now,
            )
            .order_by(Session.last_seen_at.desc())
        )
        return self._db.scalars(stmt).all()

    def revoke_all(
        self,
        user_id: uuid.UUID,
        now: datetime,
        reason: str,
        *,
        except_session_id: uuid.UUID | None = None,
    ) -> None:
        stmt = (
            update(Session)
            .where(Session.user_id == user_id, Session.revoked_at.is_(None))
            .values(revoked_at=now, revoked_reason=reason)
        )
        if except_session_id is not None:
            stmt = stmt.where(Session.id != except_session_id)
        self._db.execute(stmt)

    def add_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self._db.add(token)
        self._db.flush()
        return token

    def get_refresh_token_for_update(self, token_hash: str) -> RefreshToken | None:
        stmt = (
            select(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
            .with_for_update(of=RefreshToken)
        )
        return self._db.scalars(stmt).one_or_none()
