"""Mounts every v1 feature router. Add new feature routers here."""

from fastapi import APIRouter

from app.api.v1 import health
from app.modules.emails.router import router as emails_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(emails_router)
