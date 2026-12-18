"""Shared FastAPI dependencies for the HTTP layer."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings, get_settings
from app.modules.auth.service import ClientInfo

MAX_USER_AGENT_LENGTH = 512


def get_client_info(
    request: Request, settings: Annotated[Settings, Depends(get_settings)]
) -> ClientInfo:
    """Client IP + user agent. X-Forwarded-For is honoured only from trusted proxies (the BFF),
    so a client cannot spoof its IP by sending the header itself."""
    peer = request.client.host if request.client else None
    ip = peer
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded and peer in settings.trusted_proxies:
        ip = forwarded.split(",")[0].strip() or peer
    user_agent = request.headers.get("user-agent")
    return ClientInfo(
        ip_address=(ip or None) and ip[:45],
        user_agent=user_agent[:MAX_USER_AGENT_LENGTH] if user_agent else None,
    )


ClientInfoDep = Annotated[ClientInfo, Depends(get_client_info)]
