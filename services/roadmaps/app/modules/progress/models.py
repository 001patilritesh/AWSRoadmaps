"""ORM model for explored services (persistence only)."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Identity, Index, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin

ID_MAX_LENGTH = 64


class ExploredService(TimestampMixin, Base):
    """One service of one roadmap that one user marked as explored.

    `owner_id` is the auth service's user id: no foreign key, as users live in its database.
    Roadmap and service ids are the ids in the roadmap catalog (the frontend's JSON files today).
    """

    __tablename__ = "explored_services"
    __table_args__ = (
        UniqueConstraint(
            "owner_id",
            "roadmap_id",
            "service_id",
            name="uq_explored_services_owner_roadmap_service",
        ),
        # The activity calendar counts one owner's rows by day.
        Index("ix_explored_services_owner_explored_at", "owner_id", "explored_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    roadmap_id: Mapped[str] = mapped_column(String(ID_MAX_LENGTH))
    service_id: Mapped[str] = mapped_column(String(ID_MAX_LENGTH))
    explored_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
