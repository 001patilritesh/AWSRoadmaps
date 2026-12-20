"""Mounts every v1 feature router. Add new feature routers here."""

from fastapi import APIRouter

from app.api.v1 import health
from app.modules.lab_notes.router import router as lab_notes_router
from app.modules.progress.router import activity_router, progress_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(progress_router)
api_router.include_router(activity_router)
api_router.include_router(lab_notes_router)
