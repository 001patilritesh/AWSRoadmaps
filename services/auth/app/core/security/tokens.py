"""Access tokens (JWT, EdDSA) and opaque one-time / refresh tokens.

Access-token contract (every service verifies exactly these rules; docs/plans/auth-service.md §2.1):
header `alg=EdDSA`, `typ=at+jwt`, `kid`; claims `iss`, `aud`, `sub`, `sid`, `roles`,
`email_verified`, `mfa`, `iat`, `nbf`, `exp`, `jti`.
"""

import hashlib
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

import jwt

from app.core.clock import Clock, utc_now
from app.core.security.keys import KeyStore

ACCESS_TOKEN_TYPE = "at+jwt"
ALGORITHM = "EdDSA"
REQUIRED_CLAIMS = ["iss", "aud", "sub", "sid", "iat", "nbf", "exp", "jti"]
OPAQUE_TOKEN_BYTES = 32  # 256 bits


class InvalidTokenError(Exception):
    """The token is malformed, forged, expired or not meant for us."""


@dataclass(frozen=True)
class IssuedToken:
    token: str
    expires_at: datetime
    expires_in: int


@dataclass(frozen=True)
class AccessTokenClaims:
    user_id: uuid.UUID
    session_id: uuid.UUID
    roles: frozenset[str]
    email_verified: bool
    mfa: bool
    expires_at: datetime


class AccessTokenService:
    def __init__(
        self,
        key_store: KeyStore,
        *,
        issuer: str,
        audience: str,
        ttl_seconds: int,
        leeway_seconds: int = 30,
        clock: Clock = utc_now,
    ) -> None:
        self._keys = key_store
        self._issuer = issuer
        self._audience = audience
        self._ttl = timedelta(seconds=ttl_seconds)
        self._leeway = leeway_seconds
        self._clock = clock

    def issue(
        self,
        *,
        user_id: uuid.UUID,
        session_id: uuid.UUID,
        roles: frozenset[str],
        email_verified: bool,
        mfa: bool = False,
    ) -> IssuedToken:
        now = self._clock().replace(microsecond=0)
        expires_at = now + self._ttl
        claims: dict[str, Any] = {
            "iss": self._issuer,
            "aud": [self._audience],
            "sub": str(user_id),
            "sid": str(session_id),
            "roles": sorted(roles),
            "email_verified": email_verified,
            "mfa": mfa,
            "iat": now,
            "nbf": now,
            "exp": expires_at,
            "jti": str(uuid.uuid4()),
        }
        key = self._keys.active_key()
        token = jwt.encode(
            claims,
            key.private_key,
            algorithm=ALGORITHM,
            headers={"kid": key.kid, "typ": ACCESS_TOKEN_TYPE},
        )
        return IssuedToken(token, expires_at, int(self._ttl.total_seconds()))

    def verify(self, token: str) -> AccessTokenClaims:
        try:
            header = jwt.get_unverified_header(token)
            if header.get("alg") != ALGORITHM or header.get("typ") != ACCESS_TOKEN_TYPE:
                raise InvalidTokenError("unexpected token type or algorithm")
            key = self._keys.get(str(header.get("kid", "")))
            if key is None:
                raise InvalidTokenError("unknown signing key")
            claims = jwt.decode(
                token,
                key.public_key,
                algorithms=[ALGORITHM],  # allow-list: blocks "none" and algorithm confusion
                audience=self._audience,
                issuer=self._issuer,
                options={
                    "require": REQUIRED_CLAIMS,
                    # Time claims are checked below against the injected clock (testable).
                    "verify_exp": False,
                    "verify_nbf": False,
                    "verify_iat": False,
                },
            )
            self._check_time_claims(claims)
            return AccessTokenClaims(
                user_id=uuid.UUID(claims["sub"]),
                session_id=uuid.UUID(claims["sid"]),
                roles=frozenset(claims.get("roles", [])),
                email_verified=bool(claims.get("email_verified", False)),
                mfa=bool(claims.get("mfa", False)),
                expires_at=datetime.fromtimestamp(claims["exp"], tz=self._clock().tzinfo),
            )
        except InvalidTokenError:
            raise
        except (jwt.PyJWTError, ValueError, KeyError, TypeError) as exc:
            raise InvalidTokenError(str(exc)) from exc

    def _check_time_claims(self, claims: dict[str, Any]) -> None:
        now = self._clock().timestamp()
        if not all(isinstance(claims[c], int | float) for c in ("exp", "nbf", "iat")):
            raise InvalidTokenError("time claims must be numeric")
        if now >= claims["exp"] + self._leeway:
            raise InvalidTokenError("token expired")
        if now < claims["nbf"] - self._leeway:
            raise InvalidTokenError("token not yet valid")
        if now < claims["iat"] - self._leeway:
            raise InvalidTokenError("token issued in the future")


def new_opaque_token() -> str:
    """A 256-bit random, URL-safe token (refresh tokens, email links)."""
    return secrets.token_urlsafe(OPAQUE_TOKEN_BYTES)


def hash_opaque_token(token: str) -> str:
    """Opaque tokens are stored only as SHA-256 hashes (high-entropy input, so no salt needed)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
