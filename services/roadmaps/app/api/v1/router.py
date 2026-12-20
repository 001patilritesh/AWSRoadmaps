"""Mounts every v1 feature router. Add new feature routers here."""

from fastapi import APIRouter

from app.api.v1 import health
from app.modules.progress.router import activity_router, progress_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(progress_router)
api_router.include_router(activity_router)
