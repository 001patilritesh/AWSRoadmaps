"""Attack-style tests for access-token verification (plan §8, "Security")."""

import base64
import hashlib
import hmac
import json
import uuid
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization

from app.core.security.keys import InMemoryKeyStore
from app.core.security.tokens import AccessTokenService, InvalidTokenError
from tests.conftest import AUDIENCE, ISSUER
from tests.fakes import FrozenClock, make_key_store

USER_ID = uuid.uuid7()
SESSION_ID = uuid.uuid7()


def _service(keys: InMemoryKeyStore, clock: FrozenClock, **overrides: Any) -> AccessTokenService:
    options: dict[str, Any] = {"issuer": ISSUER, "audience": AUDIENCE, "ttl_seconds": 900}
    options.update(overrides)
    return AccessTokenService(keys, clock=clock, **options)


def _issue(service: AccessTokenService) -> str:
    return service.issue(
        user_id=USER_ID, session_id=SESSION_ID, roles=frozenset({"user"}), email_verified=True
    ).token


def _b64(data: dict[str, Any]) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()


@pytest.fixture
def keys() -> InMemoryKeyStore:
    return make_key_store()


@pytest.fixture
def service(keys: InMemoryKeyStore, clock: FrozenClock) -> AccessTokenService:
    return _service(keys, clock)


def test_valid_token_round_trips(service: AccessTokenService) -> None:
    claims = service.verify(_issue(service))

    assert claims.user_id == USER_ID
    assert claims.session_id == SESSION_ID
    assert claims.roles == {"user"}


def test_header_declares_eddsa_access_token_with_kid(
    service: AccessTokenService, keys: InMemoryKeyStore
) -> None:
    header = jwt.get_unverified_header(_issue(service))

    assert header == {"alg": "EdDSA", "typ": "at+jwt", "kid": keys.active_key().kid}


def test_expired_token_rejected_after_leeway(
    service: AccessTokenService, clock: FrozenClock
) -> None:
    token = _issue(service)

    clock.advance(seconds=900 + 29)
    service.verify(token)  # inside the 30 s leeway
    clock.advance(seconds=2)
    with pytest.raises(InvalidTokenError, match="expired"):
        service.verify(token)


def test_token_from_the_future_rejected(
    keys: InMemoryKeyStore, service: AccessTokenService, clock: FrozenClock
) -> None:
    token = _issue(service)

    clock.advance(minutes=-5)
    with pytest.raises(InvalidTokenError):
        service.verify(token)


@pytest.mark.parametrize(
    ("field", "value"), [("issuer", "https://evil.example"), ("audience", "other-api")]
)
def test_wrong_issuer_or_audience_rejected(
    keys: InMemoryKeyStore, clock: FrozenClock, field: str, value: str
) -> None:
    token = _issue(_service(keys, clock, **{field: value}))

    with pytest.raises(InvalidTokenError):
        _service(keys, clock).verify(token)


def test_alg_none_rejected(service: AccessTokenService, keys: InMemoryKeyStore) -> None:
    payload = jwt.decode(_issue(service), options={"verify_signature": False})
    header = {"alg": "none", "typ": "at+jwt", "kid": keys.active_key().kid}
    forged = f"{_b64(header)}.{_b64(payload)}."

    with pytest.raises(InvalidTokenError):
        service.verify(forged)


def test_hs256_signed_with_public_key_rejected(
    service: AccessTokenService, keys: InMemoryKeyStore
) -> None:
    """Algorithm confusion: attacker uses the *public* key as an HMAC secret."""
    payload = jwt.decode(_issue(service), options={"verify_signature": False})
    public_pem = keys.active_key().public_key.public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    header = {"alg": "HS256", "typ": "at+jwt", "kid": keys.active_key().kid}
    signing_input = f"{_b64(header)}.{_b64(payload)}".encode()
    signature = hmac.new(public_pem, signing_input, hashlib.sha256).digest()
    forged = f"{signing_input.decode()}.{base64.urlsafe_b64encode(signature).rstrip(b'=').decode()}"

    with pytest.raises(InvalidTokenError):
        service.verify(forged)


def test_tampered_payload_rejected(service: AccessTokenService) -> None:
    header, _, signature = _issue(service).split(".")
    payload = jwt.decode(_issue(service), options={"verify_signature": False})
    payload["roles"] = ["admin"]

    with pytest.raises(InvalidTokenError):
        service.verify(f"{header}.{_b64(payload)}.{signature}")


def test_token_signed_by_unknown_key_rejected(
    service: AccessTokenService, clock: FrozenClock
) -> None:
    other = _service(make_key_store("20990101T000000Z-attack"), clock)

    with pytest.raises(InvalidTokenError, match="unknown signing key"):
        service.verify(_issue(other))


def test_token_with_known_kid_but_wrong_key_rejected(
    service: AccessTokenService, keys: InMemoryKeyStore, clock: FrozenClock
) -> None:
    impostor = _service(make_key_store(keys.active_key().kid), clock)

    with pytest.raises(InvalidTokenError):
        service.verify(_issue(impostor))


def test_wrong_typ_rejected(service: AccessTokenService, keys: InMemoryKeyStore) -> None:
    payload = jwt.decode(_issue(service), options={"verify_signature": False})
    key = keys.active_key()
    token = jwt.encode(payload, key.private_key, algorithm="EdDSA", headers={"kid": key.kid})

    with pytest.raises(InvalidTokenError, match="unexpected token type"):
        service.verify(token)


def test_missing_required_claim_rejected(
    service: AccessTokenService, keys: InMemoryKeyStore
) -> None:
    payload = jwt.decode(_issue(service), options={"verify_signature": False})
    del payload["sid"]
    key = keys.active_key()
    token = jwt.encode(
        payload, key.private_key, algorithm="EdDSA", headers={"kid": key.kid, "typ": "at+jwt"}
    )

    with pytest.raises(InvalidTokenError):
        service.verify(token)


def test_key_rotation_keeps_old_tokens_valid(clock: FrozenClock) -> None:
    old_store = make_key_store("20260101T000000Z-old001")
    old_token = _issue(_service(old_store, clock))
    rotated = InMemoryKeyStore(
        [old_store.active_key(), make_key_store("20261208T000000Z-new001").active_key()]
    )
    service = _service(rotated, clock)

    assert rotated.active_key().kid == "20261208T000000Z-new001"
    assert service.verify(old_token).user_id == USER_ID
    assert jwt.get_unverified_header(_issue(service))["kid"] == "20261208T000000Z-new001"


def test_jwks_publishes_public_keys_only(keys: InMemoryKeyStore) -> None:
    (jwk,) = keys.jwks()["keys"]

    assert jwk["kty"] == "OKP"
    assert jwk["crv"] == "Ed25519"
    assert jwk["alg"] == "EdDSA"
    assert "d" not in jwk  # the private component must never be published
