import uuid
from datetime import datetime
from typing import Self

from pydantic import BaseModel

from app.modules.sessions.service import SessionInfo


class SessionRead(BaseModel):
    id: uuid.UUID
    user_agent: str | None
    ip_address: str | None
    created_at: datetime
    last_seen_at: datetime
    is_current: bool

    @classmethod
    def from_info(cls, info: SessionInfo) -> Self:
        s = info.session
        return cls(
            id=s.id,
            user_agent=s.user_agent,
            ip_address=s.ip_address,
            created_at=s.created_at,
            last_seen_at=s.last_seen_at,
            is_current=info.is_current,
        )
