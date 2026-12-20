"""Composition root for the progress feature: wires concrete implementations to abstractions."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import get_db_session
from app.modules.progress.repository import SqlAlchemyProgressRepository
from app.modules.progress.service import ProgressService


def get_progress_service(session: Annotated[Session, Depends(get_db_session)]) -> ProgressService:
    return ProgressService(repository=SqlAlchemyProgressRepository(session), uow=session)


ProgressServiceDep = Annotated[ProgressService, Depends(get_progress_service)]
