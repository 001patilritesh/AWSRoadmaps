"""User profile use cases."""

import uuid

from app.core.errors import UnauthorizedError
from app.core.unit_of_work import UnitOfWork
from app.modules.users.models import User
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserUpdate


class UserService:
    def __init__(self, users: UserRepository, uow: UnitOfWork) -> None:
        self._users = users
        self._uow = uow

    def get_active_user(self, user_id: uuid.UUID) -> User:
        user = self._users.get(user_id)
        if user is None or not user.is_active:
            # A valid token for a deleted/disabled user is treated as unauthenticated.
            raise UnauthorizedError("Not authenticated")
        return user

    def update_profile(self, user_id: uuid.UUID, data: UserUpdate) -> User:
        user = self.get_active_user(user_id)
        changes = data.model_dump(exclude_unset=True)
        if "full_name" in changes:
            user.full_name = (changes["full_name"] or "").strip() or None
            self._uow.commit()
        return user
