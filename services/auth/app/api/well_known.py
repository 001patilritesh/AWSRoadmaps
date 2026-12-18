"""Public discovery endpoints. Other services fetch signing keys here to verify access tokens."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response

from app.core.security.dependencies import get_key_store
from app.core.security.keys import KeyStore

router = APIRouter(prefix="/.well-known", tags=["discovery"])

JWKS_CACHE_SECONDS = 300


@router.get("/jwks.json")
def jwks(response: Response, keys: Annotated[KeyStore, Depends(get_key_store)]) -> dict[str, Any]:
    response.headers["Cache-Control"] = f"public, max-age={JWKS_CACHE_SECONDS}"
    return keys.jwks()
