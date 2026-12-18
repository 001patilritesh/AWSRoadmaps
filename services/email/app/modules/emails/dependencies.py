"""Composition root for the emails feature."""

from functools import lru_cache
from typing import Annotated

from fastapi import Depends

from app.adapters.factory import build_sender
from app.core.config import get_settings
from app.modules.emails.service import DeliveryPolicy, EmailService
from app.modules.emails.templates import RenderContext


@lru_cache
def get_email_service() -> EmailService:
    settings = get_settings()
    return EmailService(
        build_sender(settings),
        RenderContext(frontend_url=settings.frontend_url),
        DeliveryPolicy(
            attempts=settings.send_attempts, max_wait_seconds=settings.retry_max_wait_seconds
        ),
    )


EmailServiceDep = Annotated[EmailService, Depends(get_email_service)]
