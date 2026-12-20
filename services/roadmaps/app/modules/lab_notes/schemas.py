"""Request/response DTOs for lab notes (the API contract)."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

#: Text plus a few downscaled images; the frontend keeps each image well under 1 MB.
MAX_CONTENT_LENGTH = 6_000_000


class LabNoteWrite(BaseModel):
    content: str = Field(min_length=1, max_length=MAX_CONTENT_LENGTH)


class LabNoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    service_id: str
    content: str
    updated_at: datetime
