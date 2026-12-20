"""Data access for lab notes (Repository pattern).

`LabNoteRepository` is the abstraction the service depends on; `SqlAlchemyLabNoteRepository` is
the PostgreSQL implementation. Repositories flush, never commit. Every query is scoped to an
owner, so one user can never read or change another user's notes.
"""

import uuid
from typing import Any, Protocol, cast

from sqlalchemy import CursorResult, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.modules.lab_notes.models import LabNote


class LabNoteRepository(Protocol):
    def get(self, owner_id: uuid.UUID, service_id: str) -> LabNote | None: ...

    def save(self, owner_id: uuid.UUID, service_id: str, content: str) -> LabNote:
        """Creates the note, or replaces its content if it exists."""
        ...

    def remove(self, owner_id: uuid.UUID, service_id: str) -> bool: ...


class SqlAlchemyLabNoteRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, owner_id: uuid.UUID, service_id: str) -> LabNote | None:
        stmt = select(LabNote).where(LabNote.owner_id == owner_id, LabNote.service_id == service_id)
        return self._session.scalars(stmt).one_or_none()

    def save(self, owner_id: uuid.UUID, service_id: str, content: str) -> LabNote:
        # One statement, so two tabs saving at once never fail on the unique constraint.
        stmt = (
            insert(LabNote)
            .values(owner_id=owner_id, service_id=service_id, content=content)
            .on_conflict_do_update(
                constraint="uq_lab_notes_owner_service",
                set_={"content": content, "updated_at": func.now()},
            )
            .returning(LabNote)
        )
        return self._session.scalars(stmt, execution_options={"populate_existing": True}).one()

    def remove(self, owner_id: uuid.UUID, service_id: str) -> bool:
        stmt = delete(LabNote).where(LabNote.owner_id == owner_id, LabNote.service_id == service_id)
        result = cast("CursorResult[Any]", self._session.execute(stmt))  # DML returns a cursor
        return result.rowcount > 0
