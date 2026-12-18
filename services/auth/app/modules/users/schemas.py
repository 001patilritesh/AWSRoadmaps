import uuid
from datetime import datetime
from typing import Self

from pydantic import BaseModel, Field

from app.modules.users.models import User


class UserRead(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str | None
    email_verified: bool
    roles: list[str]
    created_at: datetime

    @classmethod
    def from_user(cls, user: User) -> Self:
        return cls(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            email_verified=user.email_verified,
            roles=sorted(user.role_names),
            created_at=user.created_at,
        )


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=200)
