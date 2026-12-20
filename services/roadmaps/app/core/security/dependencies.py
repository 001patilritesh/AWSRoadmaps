"""`CurrentPrincipal`: the dependency every protected route uses."""

from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.core.errors import UnauthorizedError
from app.core.security.jwt_verifier import (
    InvalidTokenError,
    JwksKeyResolver,
    JwtVerifier,
    Principal,
)


@lru_cache
def get_jwt_verifier() -> JwtVerifier:
    settings = get_settings()
    resolver = JwksKeyResolver(
        settings.auth_jwks_url,
        cache_seconds=settings.jwks_cache_seconds,
        timeout_seconds=settings.jwks_timeout_seconds,
    )
    return JwtVerifier(
        resolver,
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
        leeway_seconds=settings.jwt_leeway_seconds,
    )


_bearer = HTTPBearer(auto_error=False, description="Access token issued by the auth service")


def get_current_principal(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    verifier: Annotated[JwtVerifier, Depends(get_jwt_verifier)],
) -> Principal:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Not authenticated")
    try:
        return verifier.verify(credentials.credentials)
    except InvalidTokenError:
        raise UnauthorizedError("Invalid or expired access token") from None


CurrentPrincipal = Annotated[Principal, Depends(get_current_principal)]
