"""ORM model for lab notes (persistence only)."""

import uuid

from sqlalchemy import BigInteger, Identity, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin
from app.modules.progress.models import ID_MAX_LENGTH


class LabNote(TimestampMixin, Base):
    """One user's personal copy of one service's lab guide.

    `content` is the guide as the user edited it: HTML with their highlights and images (as data
    URLs). It is only ever shown to its owner, and the frontend sanitizes it before showing it.
    `owner_id` is the auth service's user id: no foreign key, as users live in its database.
    """

    __tablename__ = "lab_notes"
    __table_args__ = (
        # Also the index for every lookup, which is always by owner and service.
        UniqueConstraint("owner_id", "service_id", name="uq_lab_notes_owner_service"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    service_id: Mapped[str] = mapped_column(String(ID_MAX_LENGTH))
    content: Mapped[str] = mapped_column(Text)
