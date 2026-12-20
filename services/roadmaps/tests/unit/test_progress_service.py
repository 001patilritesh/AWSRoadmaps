from datetime import date, timedelta

import pytest

from app.core.errors import ValidationFailedError
from app.modules.progress.service import ProgressService
from tests.conftest import NOW, USER_A, USER_B
from tests.fakes import FakeClock, FakeUnitOfWork


def test_mark_explored_new_service_records_now_and_commits(
    service: ProgressService, uow: FakeUnitOfWork
) -> None:
    explored = service.mark_explored(USER_A, "dva-c03", "iam")

    assert explored.service_id == "iam"
    assert explored.explored_at == NOW
    assert uow.commits == 1


def test_mark_explored_twice_keeps_first_time(service: ProgressService, clock: FakeClock) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")
    clock.now = NOW + timedelta(days=2)

    again = service.mark_explored(USER_A, "dva-c03", "iam")

    assert again.explored_at == NOW
    assert [e.service_id for e in service.roadmap_progress(USER_A, "dva-c03").explored] == ["iam"]


def test_unmark_explored_removes_service_and_commits(
    service: ProgressService, uow: FakeUnitOfWork
) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")

    service.unmark_explored(USER_A, "dva-c03", "iam")

    assert service.roadmap_progress(USER_A, "dva-c03").explored == []
    assert uow.commits == 2


def test_unmark_explored_unknown_service_commits_nothing(
    service: ProgressService, uow: FakeUnitOfWork
) -> None:
    service.unmark_explored(USER_A, "dva-c03", "iam")

    assert uow.commits == 0


def test_roadmap_progress_is_per_user_and_per_roadmap(service: ProgressService) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")
    service.mark_explored(USER_A, "saa-c03", "vpc")
    service.mark_explored(USER_B, "dva-c03", "sts")

    progress = service.roadmap_progress(USER_A, "dva-c03")

    assert [e.service_id for e in progress.explored] == ["iam"]


def test_summaries_count_each_roadmap_with_last_explored_time(
    service: ProgressService, clock: FakeClock
) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")
    clock.now = NOW + timedelta(hours=1)
    service.mark_explored(USER_A, "dva-c03", "sts")
    service.mark_explored(USER_B, "dva-c03", "s3")

    summaries = service.summaries(USER_A)

    assert [(s.roadmap_id, s.explored_count) for s in summaries] == [("dva-c03", 2)]
    assert summaries[0].last_explored_at == NOW + timedelta(hours=1)


def test_activity_defaults_to_the_last_year_ending_today(service: ProgressService) -> None:
    activity = service.activity(USER_A, timezone="UTC")

    assert activity.end == date(2026, 12, 17)
    assert (activity.end - activity.start).days == 364
    assert activity.total == 0
    assert activity.days == []


def test_activity_counts_services_per_day(service: ProgressService, clock: FakeClock) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")
    service.mark_explored(USER_A, "dva-c03", "sts")
    clock.now = NOW - timedelta(days=3)
    service.mark_explored(USER_A, "dva-c03", "s3")
    service.mark_explored(USER_B, "dva-c03", "vpc")

    activity = service.activity(USER_A, timezone="UTC", end=date(2026, 12, 17))

    assert [(d.date, d.count) for d in activity.days] == [
        (date(2026, 12, 14), 1),
        (date(2026, 12, 17), 2),
    ]
    assert activity.total == 3


def test_activity_uses_the_callers_time_zone(service: ProgressService, clock: FakeClock) -> None:
    clock.now = NOW.replace(hour=23)  # 23:00 UTC is already the next day in Tokyo
    service.mark_explored(USER_A, "dva-c03", "iam")

    tokyo = service.activity(USER_A, timezone="Asia/Tokyo", end=date(2026, 12, 18))

    assert [(d.date, d.count) for d in tokyo.days] == [(date(2026, 12, 18), 1)]


def test_activity_today_follows_the_time_zone(service: ProgressService, clock: FakeClock) -> None:
    clock.now = NOW.replace(hour=23)

    assert service.activity(USER_A, timezone="Asia/Tokyo").end == date(2026, 12, 18)


def test_activity_leaves_out_days_outside_the_range(
    service: ProgressService, clock: FakeClock
) -> None:
    service.mark_explored(USER_A, "dva-c03", "iam")

    activity = service.activity(
        USER_A, timezone="UTC", start=date(2026, 12, 1), end=date(2026, 12, 16)
    )

    assert activity.total == 0


@pytest.mark.parametrize(
    ("timezone", "start", "end", "message"),
    [
        ("Mars/Olympus", None, None, "Unknown time zone"),
        ("UTC", date(2026, 12, 10), date(2026, 12, 1), "start must not be after end"),
        ("UTC", date(2025, 1, 1), date(2026, 12, 1), "At most"),
    ],
)
def test_activity_bad_input_raises_validation_failed(
    service: ProgressService, timezone: str, start: date | None, end: date | None, message: str
) -> None:
    with pytest.raises(ValidationFailedError, match=message):
        service.activity(USER_A, timezone=timezone, start=start, end=end)
