"""Composition root for the lab notes feature: wires concrete implementations to abstractions."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import get_db_session
from app.modules.lab_notes.repository import SqlAlchemyLabNoteRepository
from app.modules.lab_notes.service import LabNoteService


def get_lab_note_service(session: Annotated[Session, Depends(get_db_session)]) -> LabNoteService:
    return LabNoteService(repository=SqlAlchemyLabNoteRepository(session), uow=session)


LabNoteServiceDep = Annotated[LabNoteService, Depends(get_lab_note_service)]
