"""Composition root for security primitives, plus `CurrentClaims` for protected routes."""

from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.core.errors import UnauthorizedError
from app.core.security.keys import KeyStore, load_key_store
from app.core.security.passwords import Argon2PasswordHasher, PasswordHasher
from app.core.security.tokens import AccessTokenClaims, AccessTokenService, InvalidTokenError


@lru_cache
def get_key_store() -> KeyStore:
    settings = get_settings()
    return load_key_store(settings.signing_keys_dir, settings.active_signing_kid)


@lru_cache
def get_access_token_service() -> AccessTokenService:
    settings = get_settings()
    return AccessTokenService(
        get_key_store(),
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
        ttl_seconds=settings.access_token_ttl_seconds,
        leeway_seconds=settings.jwt_leeway_seconds,
    )


@lru_cache
def get_password_hasher() -> PasswordHasher:
    return Argon2PasswordHasher()


_bearer = HTTPBearer(auto_error=False, description="Access token (JWT) from /auth/login")


def get_current_claims(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    tokens: Annotated[AccessTokenService, Depends(get_access_token_service)],
) -> AccessTokenClaims:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Not authenticated")
    try:
        return tokens.verify(credentials.credentials)
    except InvalidTokenError:
        raise UnauthorizedError("Invalid or expired access token") from None


CurrentClaims = Annotated[AccessTokenClaims, Depends(get_current_claims)]
