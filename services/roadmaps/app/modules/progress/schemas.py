"""Request/response DTOs for progress and activity (the API contract)."""

from datetime import date, datetime
from typing import Annotated

from fastapi import Path
from pydantic import BaseModel, ConfigDict

from app.modules.progress.models import ID_MAX_LENGTH

ID_PATTERN = r"^[a-z0-9-]+$"
CatalogId = Annotated[str, Path(pattern=ID_PATTERN, min_length=1, max_length=ID_MAX_LENGTH)]


class ExploredServiceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    service_id: str
    explored_at: datetime


class RoadmapProgressRead(BaseModel):
    roadmap_id: str
    explored: list[ExploredServiceRead]


class RoadmapProgressSummary(BaseModel):
    roadmap_id: str
    explored_count: int
    last_explored_at: datetime


class ActivityDay(BaseModel):
    date: date
    count: int


class ActivityRead(BaseModel):
    """Services explored per day, in the caller's time zone. Days without any are left out."""

    start: date
    end: date
    timezone: str
    total: int
    days: list[ActivityDay]
