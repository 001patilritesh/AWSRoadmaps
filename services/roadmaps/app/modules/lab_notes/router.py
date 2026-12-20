"""HTTP endpoints for lab notes. Translation only: request -> service -> response.

Every endpoint requires a valid access token; the caller's user id scopes all data access.
"""

from fastapi import APIRouter, status

from app.core.security.dependencies import CurrentPrincipal
from app.modules.lab_notes.dependencies import LabNoteServiceDep
from app.modules.lab_notes.schemas import LabNoteRead, LabNoteWrite
from app.modules.progress.schemas import CatalogId

router = APIRouter(prefix="/lab-notes", tags=["lab-notes"])


@router.get("/{service_id}", response_model=LabNoteRead)
def get_lab_note(
    service_id: CatalogId, principal: CurrentPrincipal, service: LabNoteServiceDep
) -> LabNoteRead:
    """The caller's copy of the service's lab; 404 when they haven't changed it."""
    return service.get(principal.user_id, service_id)


@router.put("/{service_id}", response_model=LabNoteRead)
def save_lab_note(
    service_id: CatalogId,
    body: LabNoteWrite,
    principal: CurrentPrincipal,
    service: LabNoteServiceDep,
) -> LabNoteRead:
    return service.save(principal.user_id, service_id, body.content)


@router.delete("/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def reset_lab_note(
    service_id: CatalogId, principal: CurrentPrincipal, service: LabNoteServiceDep
) -> None:
    """Drops the caller's copy, so the original lab shows again."""
    service.reset(principal.user_id, service_id)
