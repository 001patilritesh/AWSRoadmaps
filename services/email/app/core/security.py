"""Service-to-service authentication: callers present the shared internal API key.

Only backend services (today: auth) call this service, server to server; it is never exposed
through the Next.js BFF. The key is compared in constant time.
"""

import hmac
from typing import Annotated

from fastapi import Depends, Header

from app.core.config import Settings, get_settings
from app.core.errors import UnauthorizedError

API_KEY_HEADER = "X-Internal-Api-Key"


def require_internal_api_key(
    settings: Annotated[Settings, Depends(get_settings)],
    x_internal_api_key: Annotated[str | None, Header(alias=API_KEY_HEADER)] = None,
) -> None:
    expected = settings.internal_api_key.get_secret_value().encode()
    if x_internal_api_key is None or not hmac.compare_digest(x_internal_api_key.encode(), expected):
        raise UnauthorizedError("Missing or invalid internal API key")


InternalCaller = Annotated[None, Depends(require_internal_api_key)]
