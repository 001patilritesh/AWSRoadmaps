"""Verifies auth-service access tokens locally, using its published public keys (JWKS).

This is the standard recipe every resource service copies (docs/architecture.md,
"Service authentication"). Rules: EdDSA only, `typ=at+jwt`, known `kid`, and valid
`iss` / `aud` / `exp` / `nbf` with a small leeway.
"""

import uuid
from dataclasses import dataclass
from typing import Any, Protocol

import jwt
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

ACCESS_TOKEN_TYPE = "at+jwt"
ALGORITHM = "EdDSA"
REQUIRED_CLAIMS = ["iss", "aud", "sub", "sid", "iat", "nbf", "exp", "jti"]


class InvalidTokenError(Exception):
    """The token is malformed, forged, expired or not meant for us."""


@dataclass(frozen=True)
class Principal:
    """The authenticated caller, as asserted by a verified access token."""

    user_id: uuid.UUID
    session_id: uuid.UUID
    roles: frozenset[str]
    email_verified: bool


class SigningKeyResolver(Protocol):
    def public_key_for(self, kid: str) -> Ed25519PublicKey | None: ...


class JwksKeyResolver:
    """Fetches and caches the auth service's JWKS; refetches (rate-limited) on an unknown kid,
    which is how key rotation reaches us without a restart."""

    def __init__(self, jwks_url: str, *, cache_seconds: int, timeout_seconds: float) -> None:
        self._client = jwt.PyJWKClient(
            jwks_url,
            cache_keys=True,
            cache_jwk_set=True,
            lifespan=cache_seconds,
            timeout=timeout_seconds,
        )

    def public_key_for(self, kid: str) -> Ed25519PublicKey | None:
        try:
            key = self._client.get_signing_key(kid).key
        except jwt.PyJWKClientError:
            return None
        return key if isinstance(key, Ed25519PublicKey) else None


class JwtVerifier:
    def __init__(
        self, keys: SigningKeyResolver, *, issuer: str, audience: str, leeway_seconds: int = 30
    ) -> None:
        self._keys = keys
        self._issuer = issuer
        self._audience = audience
        self._leeway = leeway_seconds

    def verify(self, token: str) -> Principal:
        try:
            header = jwt.get_unverified_header(token)
            if header.get("alg") != ALGORITHM or header.get("typ") != ACCESS_TOKEN_TYPE:
                raise InvalidTokenError("unexpected token type or algorithm")
            key = self._keys.public_key_for(str(header.get("kid", "")))
            if key is None:
                raise InvalidTokenError("unknown signing key")
            claims: dict[str, Any] = jwt.decode(
                token,
                key,
                algorithms=[ALGORITHM],  # allow-list: blocks "none" and algorithm confusion
                audience=self._audience,
                issuer=self._issuer,
                leeway=self._leeway,
                options={"require": REQUIRED_CLAIMS},
            )
            return Principal(
                user_id=uuid.UUID(claims["sub"]),
                session_id=uuid.UUID(claims["sid"]),
                roles=frozenset(claims.get("roles", [])),
                email_verified=bool(claims.get("email_verified", False)),
            )
        except InvalidTokenError:
            raise
        except (jwt.PyJWTError, ValueError, KeyError, TypeError) as exc:
            raise InvalidTokenError(str(exc)) from exc
