"""Attack-style tests for access-token verification in a resource service."""

import base64
import json
import time
import uuid
from collections.abc import Mapping
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from app.core.security.jwt_verifier import InvalidTokenError, JwtVerifier
from tests.fakes import TEST_KID, TokenFactory

USER = uuid.UUID("01900000-0000-7000-8000-0000000000aa")


def _b64(data: Mapping[str, object]) -> str:
    raw = json.dumps(data, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def test_verify_valid_token_returns_principal(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    principal = verifier.verify(tokens.mint(USER, roles=["user", "admin"]))

    assert principal.user_id == USER
    assert principal.roles == frozenset({"user", "admin"})
    assert principal.email_verified is True


def test_verify_alg_none_is_rejected(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    header = {"alg": "none", "typ": "at+jwt", "kid": TEST_KID}
    token = f"{_b64(header)}.{_b64(tokens.claims(USER))}."

    with pytest.raises(InvalidTokenError):
        verifier.verify(token)


def test_verify_hs256_key_confusion_is_rejected(
    verifier: JwtVerifier, tokens: TokenFactory
) -> None:
    secret = b"attacker-guess-of-the-public-key-bytes-000"
    token = jwt.encode(
        tokens.claims(USER), secret, "HS256", headers={"typ": "at+jwt", "kid": TEST_KID}
    )

    with pytest.raises(InvalidTokenError):
        verifier.verify(token)


def test_verify_token_signed_by_impostor_key_is_rejected(verifier: JwtVerifier) -> None:
    impostor = TokenFactory(Ed25519PrivateKey.generate(), kid=TEST_KID)

    with pytest.raises(InvalidTokenError):
        verifier.verify(impostor.mint(USER))


def test_verify_unknown_kid_is_rejected(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    with pytest.raises(InvalidTokenError, match="unknown signing key"):
        verifier.verify(tokens.mint(USER, headers={"kid": "rotated-away"}))


def test_verify_tampered_payload_is_rejected(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    header, _, signature = tokens.mint(USER).split(".")
    forged = _b64(tokens.claims(uuid.uuid4()))

    with pytest.raises(InvalidTokenError):
        verifier.verify(f"{header}.{forged}.{signature}")


def test_verify_wrong_typ_is_rejected(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    with pytest.raises(InvalidTokenError):
        verifier.verify(tokens.mint(USER, headers={"typ": "JWT"}))


@pytest.mark.parametrize(
    ("claim", "value"),
    [("iss", "http://evil.test"), ("aud", ["some-other-api"])],
)
def test_verify_wrong_issuer_or_audience_is_rejected(
    verifier: JwtVerifier, tokens: TokenFactory, claim: str, value: Any
) -> None:
    with pytest.raises(InvalidTokenError):
        verifier.verify(tokens.mint(USER, **{claim: value}))


def test_verify_expired_token_beyond_leeway_is_rejected(
    verifier: JwtVerifier, tokens: TokenFactory
) -> None:
    past = int(time.time()) - 3600

    with pytest.raises(InvalidTokenError):
        verifier.verify(tokens.mint(USER, iat=past, nbf=past, exp=past + 900))


def test_verify_token_not_yet_valid_is_rejected(
    verifier: JwtVerifier, tokens: TokenFactory
) -> None:
    future = int(time.time()) + 3600

    with pytest.raises(InvalidTokenError):
        verifier.verify(tokens.mint(USER, nbf=future, exp=future + 900))


@pytest.mark.parametrize("claim", ["sub", "sid", "exp", "jti"])
def test_verify_missing_required_claim_is_rejected(
    verifier: JwtVerifier, tokens: TokenFactory, claim: str
) -> None:
    claims = tokens.claims(USER)
    del claims[claim]
    token = jwt.encode(
        claims, tokens.private_key, "EdDSA", headers={"typ": "at+jwt", "kid": TEST_KID}
    )

    with pytest.raises(InvalidTokenError):
        verifier.verify(token)


def test_verify_non_uuid_subject_is_rejected(verifier: JwtVerifier, tokens: TokenFactory) -> None:
    claims = tokens.claims(USER, sub="admin")
    token = jwt.encode(
        claims, tokens.private_key, "EdDSA", headers={"typ": "at+jwt", "kid": TEST_KID}
    )

    with pytest.raises(InvalidTokenError):
        verifier.verify(token)
