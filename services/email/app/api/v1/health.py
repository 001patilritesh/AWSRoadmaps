"""Liveness and readiness probes (same contract in every service).

The email service has no database; readiness reports the configured delivery backend without
contacting the mail server (probes run often and must not spam the provider).
"""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings

router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
def ready(settings: Annotated[Settings, Depends(get_settings)]) -> dict[str, str]:
    return {"status": "ok", "email_backend": settings.email_backend}
