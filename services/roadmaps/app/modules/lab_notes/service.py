"""Business rules for lab notes (no FastAPI, no SQL)."""

import uuid

from app.core.errors import NotFoundError
from app.core.unit_of_work import UnitOfWork
from app.modules.lab_notes.repository import LabNoteRepository
from app.modules.lab_notes.schemas import LabNoteRead


class LabNoteService:
    """Keeps each user's personal copy of a lab guide; without one, the original guide is shown."""

    def __init__(self, repository: LabNoteRepository, uow: UnitOfWork) -> None:
        self._repository = repository
        self._uow = uow

    def get(self, owner_id: uuid.UUID, service_id: str) -> LabNoteRead:
        """Raises:
        NotFoundError: the user hasn't changed this service's lab.
        """
        note = self._repository.get(owner_id, service_id)
        if note is None:
            raise NotFoundError(f"No notes for the {service_id} lab")
        return LabNoteRead.model_validate(note)

    def save(self, owner_id: uuid.UUID, service_id: str, content: str) -> LabNoteRead:
        note = self._repository.save(owner_id, service_id, content)
        self._uow.commit()
        return LabNoteRead.model_validate(note)

    def reset(self, owner_id: uuid.UUID, service_id: str) -> None:
        """Back to the original guide. Idempotent."""
        if self._repository.remove(owner_id, service_id):
            self._uow.commit()
