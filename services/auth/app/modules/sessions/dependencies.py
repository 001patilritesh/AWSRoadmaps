"""Composition root for the sessions feature."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import get_db_session
from app.modules.sessions.repository import SqlAlchemySessionRepository
from app.modules.sessions.service import SessionService


def get_session_service(db: Annotated[Session, Depends(get_db_session)]) -> SessionService:
    return SessionService(SqlAlchemySessionRepository(db), uow=db)


SessionServiceDep = Annotated[SessionService, Depends(get_session_service)]
