import uuid

import pytest

from app.core.errors import NotFoundError
from app.modules.lab_notes.service import LabNoteService
from tests.fakes import FakeUnitOfWork

USER = uuid.UUID("01900000-0000-7000-8000-00000000000a")


def test_get_without_a_note_raises_not_found(lab_notes: LabNoteService) -> None:
    with pytest.raises(NotFoundError):
        lab_notes.get(USER, "vpc")


def test_save_twice_keeps_the_latest_content_and_commits(
    lab_notes: LabNoteService, uow: FakeUnitOfWork
) -> None:
    lab_notes.save(USER, "vpc", "<p>first</p>")

    saved = lab_notes.save(USER, "vpc", "<p>second</p>")

    assert saved.content == "<p>second</p>"
    assert lab_notes.get(USER, "vpc").content == "<p>second</p>"
    assert uow.commits == 2


def test_reset_removes_the_note_and_is_idempotent(
    lab_notes: LabNoteService, uow: FakeUnitOfWork
) -> None:
    lab_notes.save(USER, "vpc", "<p>mine</p>")

    lab_notes.reset(USER, "vpc")
    lab_notes.reset(USER, "vpc")

    with pytest.raises(NotFoundError):
        lab_notes.get(USER, "vpc")
    assert uow.commits == 2
