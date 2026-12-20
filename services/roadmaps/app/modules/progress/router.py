"""HTTP endpoints for progress and activity. Translation only: request -> service -> response.

Every endpoint requires a valid access token; the caller's user id scopes all data access.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.security.dependencies import CurrentPrincipal
from app.modules.progress.dependencies import ProgressServiceDep
from app.modules.progress.schemas import (
    ActivityRead,
    CatalogId,
    ExploredServiceRead,
    RoadmapProgressRead,
    RoadmapProgressSummary,
)

progress_router = APIRouter(prefix="/progress", tags=["progress"])
activity_router = APIRouter(prefix="/activity", tags=["activity"])

TIMEZONE_MAX_LENGTH = 64


@progress_router.get("", response_model=list[RoadmapProgressSummary])
def list_progress(
    principal: CurrentPrincipal, service: ProgressServiceDep
) -> list[RoadmapProgressSummary]:
    """How many services the caller explored in each roadmap they started."""
    return service.summaries(principal.user_id)


@progress_router.get("/{roadmap_id}", response_model=RoadmapProgressRead)
def get_progress(
    roadmap_id: CatalogId, principal: CurrentPrincipal, service: ProgressServiceDep
) -> RoadmapProgressRead:
    return service.roadmap_progress(principal.user_id, roadmap_id)


@progress_router.put("/{roadmap_id}/services/{service_id}", response_model=ExploredServiceRead)
def mark_explored(
    roadmap_id: CatalogId,
    service_id: CatalogId,
    principal: CurrentPrincipal,
    service: ProgressServiceDep,
) -> ExploredServiceRead:
    return service.mark_explored(principal.user_id, roadmap_id, service_id)


@progress_router.delete(
    "/{roadmap_id}/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT
)
def unmark_explored(
    roadmap_id: CatalogId,
    service_id: CatalogId,
    principal: CurrentPrincipal,
    service: ProgressServiceDep,
) -> None:
    service.unmark_explored(principal.user_id, roadmap_id, service_id)


@activity_router.get("", response_model=ActivityRead)
def get_activity(
    principal: CurrentPrincipal,
    service: ProgressServiceDep,
    tz: Annotated[str, Query(min_length=1, max_length=TIMEZONE_MAX_LENGTH)] = "UTC",
    start: date | None = None,
    end: date | None = None,
) -> ActivityRead:
    """Services explored per day (default: the last year), for the activity calendar."""
    return service.activity(principal.user_id, timezone=tz, start=start, end=end)
