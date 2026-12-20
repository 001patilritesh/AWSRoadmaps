"""Data access for explored services (Repository pattern).

`ProgressRepository` is the abstraction the service depends on (Dependency Inversion);
`SqlAlchemyProgressRepository` is the PostgreSQL implementation. Repositories flush, never
commit. Every query is scoped to an owner, so one user can never see another user's progress.
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Protocol, cast

from sqlalchemy import CursorResult, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.modules.progress.models import ExploredService


@dataclass(frozen=True)
class RoadmapTotals:
    roadmap_id: str
    explored_count: int
    last_explored_at: datetime


class ProgressRepository(Protocol):
    def list_for_roadmap(
        self, owner_id: uuid.UUID, roadmap_id: str
    ) -> Sequence[ExploredService]: ...

    def ensure(
        self, owner_id: uuid.UUID, roadmap_id: str, service_id: str, explored_at: datetime
    ) -> ExploredService:
        """The row for this service, created with `explored_at` only if it does not exist."""
        ...

    def remove(self, owner_id: uuid.UUID, roadmap_id: str, service_id: str) -> bool: ...

    def totals(self, owner_id: uuid.UUID) -> Sequence[RoadmapTotals]: ...

    def count_by_day(
        self, owner_id: uuid.UUID, *, start: datetime, end: datetime, timezone: str
    ) -> dict[date, int]:
        """Rows explored in [start, end), counted by calendar day in `timezone`."""
        ...


class SqlAlchemyProgressRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_for_roadmap(self, owner_id: uuid.UUID, roadmap_id: str) -> Sequence[ExploredService]:
        stmt = (
            select(ExploredService)
            .where(ExploredService.owner_id == owner_id, ExploredService.roadmap_id == roadmap_id)
            .order_by(ExploredService.explored_at, ExploredService.id)
        )
        return self._session.scalars(stmt).all()

    def ensure(
        self, owner_id: uuid.UUID, roadmap_id: str, service_id: str, explored_at: datetime
    ) -> ExploredService:
        # ON CONFLICT DO NOTHING: a double click or two tabs never fail on the unique constraint.
        self._session.execute(
            insert(ExploredService)
            .values(
                owner_id=owner_id,
                roadmap_id=roadmap_id,
                service_id=service_id,
                explored_at=explored_at,
            )
            .on_conflict_do_nothing(constraint="uq_explored_services_owner_roadmap_service")
        )
        stmt = select(ExploredService).where(
            ExploredService.owner_id == owner_id,
            ExploredService.roadmap_id == roadmap_id,
            ExploredService.service_id == service_id,
        )
        return self._session.scalars(stmt).one()

    def remove(self, owner_id: uuid.UUID, roadmap_id: str, service_id: str) -> bool:
        stmt = delete(ExploredService).where(
            ExploredService.owner_id == owner_id,
            ExploredService.roadmap_id == roadmap_id,
            ExploredService.service_id == service_id,
        )
        result = cast("CursorResult[Any]", self._session.execute(stmt))  # DML returns a cursor
        return result.rowcount > 0

    def totals(self, owner_id: uuid.UUID) -> Sequence[RoadmapTotals]:
        stmt = (
            select(
                ExploredService.roadmap_id,
                func.count(),
                func.max(ExploredService.explored_at),
            )
            .where(ExploredService.owner_id == owner_id)
            .group_by(ExploredService.roadmap_id)
            .order_by(ExploredService.roadmap_id)
        )
        return [RoadmapTotals(*row) for row in self._session.execute(stmt).tuples()]

    def count_by_day(
        self, owner_id: uuid.UUID, *, start: datetime, end: datetime, timezone: str
    ) -> dict[date, int]:
        day = func.date(func.timezone(timezone, ExploredService.explored_at))
        stmt = (
            select(day, func.count())
            .where(
                ExploredService.owner_id == owner_id,
                ExploredService.explored_at >= start,
                ExploredService.explored_at < end,
            )
            .group_by(day)
        )
        return dict(self._session.execute(stmt).tuples().all())
