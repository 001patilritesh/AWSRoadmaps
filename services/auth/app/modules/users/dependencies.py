"""Composition root for the users feature."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import get_db_session
from app.modules.users.repository import SqlAlchemyUserRepository
from app.modules.users.service import UserService


def get_user_service(db: Annotated[Session, Depends(get_db_session)]) -> UserService:
    return UserService(SqlAlchemyUserRepository(db), uow=db)


UserServiceDep = Annotated[UserService, Depends(get_user_service)]
