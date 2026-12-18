"""Data access for one-time codes (Repository pattern). Never commits."""

import uuid
from datetime import datetime
from typing import Protocol

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.modules.one_time_tokens.models import OneTimeToken, TokenPurpose


class OneTimeTokenRepository(Protocol):
    def add(self, token: OneTimeToken) -> OneTimeToken: ...

    def get_active_for_update(
        self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime
    ) -> OneTimeToken | None:
        """The user's newest unused, unexpired code for this purpose, row-locked so concurrent
        guesses are counted one after another."""
        ...

    def expire_unused(self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime) -> None:
        """Mark every still-unused code of this user and purpose as used (superseded)."""
        ...


class SqlAlchemyOneTimeTokenRepository:
    def __init__(self, db: Session) -> None:
        self._db = db

    def add(self, token: OneTimeToken) -> OneTimeToken:
        self._db.add(token)
        self._db.flush()
        return token

    def get_active_for_update(
        self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime
    ) -> OneTimeToken | None:
        stmt = (
            select(OneTimeToken)
            .where(
                OneTimeToken.user_id == user_id,
                OneTimeToken.purpose == purpose,
                OneTimeToken.used_at.is_(None),
                OneTimeToken.expires_at > now,
            )
            .order_by(OneTimeToken.created_at.desc())
            .limit(1)
            .with_for_update(of=OneTimeToken)
        )
        return self._db.scalars(stmt).one_or_none()

    def expire_unused(self, user_id: uuid.UUID, purpose: TokenPurpose, now: datetime) -> None:
        self._db.execute(
            update(OneTimeToken)
            .where(
                OneTimeToken.user_id == user_id,
                OneTimeToken.purpose == purpose,
                OneTimeToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
