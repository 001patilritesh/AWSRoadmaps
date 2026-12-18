"""HTTP endpoints for the signed-in user's sessions (devices)."""

import uuid

from fastapi import APIRouter, status

from app.core.security.dependencies import CurrentClaims
from app.modules.sessions.dependencies import SessionServiceDep
from app.modules.sessions.schemas import SessionRead

router = APIRouter(prefix="/auth", tags=["sessions"])


@router.get("/sessions", response_model=list[SessionRead])
def list_sessions(claims: CurrentClaims, service: SessionServiceDep) -> list[SessionRead]:
    infos = service.list_sessions(claims.user_id, claims.session_id)
    return [SessionRead.from_info(info) for info in infos]


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_session(
    session_id: uuid.UUID, claims: CurrentClaims, service: SessionServiceDep
) -> None:
    service.revoke_session(claims.user_id, claims.session_id, session_id)


@router.post("/logout-all", status_code=status.HTTP_204_NO_CONTENT)
def logout_all(claims: CurrentClaims, service: SessionServiceDep) -> None:
    service.logout_all(claims.user_id, claims.session_id)
