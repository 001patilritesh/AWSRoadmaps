"""Business rules for learning progress (no FastAPI, no SQL)."""

import uuid
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.clock import Clock, utc_now
from app.core.errors import ValidationFailedError
from app.core.unit_of_work import UnitOfWork
from app.modules.progress.repository import ProgressRepository
from app.modules.progress.schemas import (
    ActivityDay,
    ActivityRead,
    ExploredServiceRead,
    RoadmapProgressRead,
    RoadmapProgressSummary,
)

#: The calendar shows a year: today and the 364 days before it, like GitHub's.
DEFAULT_ACTIVITY_DAYS = 365
#: A little more than a year, so a leap year or a calendar starting on a Sunday still fits.
MAX_ACTIVITY_DAYS = 371


class ProgressService:
    """Marks services as explored and reports progress and daily activity for one user."""

    def __init__(
        self, repository: ProgressRepository, uow: UnitOfWork, clock: Clock = utc_now
    ) -> None:
        self._repository = repository
        self._uow = uow
        self._clock = clock

    def roadmap_progress(self, owner_id: uuid.UUID, roadmap_id: str) -> RoadmapProgressRead:
        explored = self._repository.list_for_roadmap(owner_id, roadmap_id)
        return RoadmapProgressRead(
            roadmap_id=roadmap_id,
            explored=[ExploredServiceRead.model_validate(item) for item in explored],
        )

    def summaries(self, owner_id: uuid.UUID) -> list[RoadmapProgressSummary]:
        return [
            RoadmapProgressSummary(
                roadmap_id=t.roadmap_id,
                explored_count=t.explored_count,
                last_explored_at=t.last_explored_at,
            )
            for t in self._repository.totals(owner_id)
        ]

    def mark_explored(
        self, owner_id: uuid.UUID, roadmap_id: str, service_id: str
    ) -> ExploredServiceRead:
        """Idempotent: marking a service twice keeps the first time it was explored."""
        item = self._repository.ensure(owner_id, roadmap_id, service_id, self._clock())
        self._uow.commit()
        return ExploredServiceRead.model_validate(item)

    def unmark_explored(self, owner_id: uuid.UUID, roadmap_id: str, service_id: str) -> None:
        """Idempotent: unmarking a service that is not explored changes nothing."""
        if self._repository.remove(owner_id, roadmap_id, service_id):
            self._uow.commit()

    def activity(
        self,
        owner_id: uuid.UUID,
        *,
        timezone: str,
        start: date | None = None,
        end: date | None = None,
    ) -> ActivityRead:
        """Services explored per day from `start` to `end` (inclusive), in `timezone`.

        Raises:
            ValidationFailedError: unknown time zone, or a range that is reversed or too long.
        """
        zone = _zone(timezone)
        end = end or self._clock().astimezone(zone).date()
        start = start or end - timedelta(days=DEFAULT_ACTIVITY_DAYS - 1)
        if start > end:
            raise ValidationFailedError("start must not be after end")
        if (end - start).days + 1 > MAX_ACTIVITY_DAYS:
            raise ValidationFailedError(f"At most {MAX_ACTIVITY_DAYS} days at a time")

        counts = self._repository.count_by_day(
            owner_id,
            start=_midnight_utc(start, zone),
            end=_midnight_utc(end + timedelta(days=1), zone),
            timezone=timezone,
        )
        days = [
            ActivityDay(date=d, count=n) for d, n in sorted(counts.items()) if start <= d <= end
        ]
        return ActivityRead(
            start=start,
            end=end,
            timezone=timezone,
            total=sum(d.count for d in days),
            days=days,
        )


def _zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError, ValueError:
        raise ValidationFailedError(f"Unknown time zone: {name}") from None


def _midnight_utc(day: date, zone: ZoneInfo) -> datetime:
    return datetime.combine(day, time.min, tzinfo=zone).astimezone(UTC)
