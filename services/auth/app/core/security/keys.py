"""Signing-key storage and JWKS publication.

Keys are Ed25519 private keys stored as `<kid>.pem` (see scripts/generate_signing_key.py).
Key ids sort chronologically, so the newest key is the default signer; every loaded key is
published in the JWKS so tokens signed by a previous key keep verifying during rotation.
"""

import base64
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey


class SigningKeyError(RuntimeError):
    """Signing keys are missing or invalid: the service must not start."""


@dataclass(frozen=True)
class SigningKey:
    kid: str
    private_key: Ed25519PrivateKey

    @property
    def public_key(self) -> Ed25519PublicKey:
        return self.private_key.public_key()

    def to_public_jwk(self) -> dict[str, str]:
        raw = self.public_key.public_bytes(
            encoding=serialization.Encoding.Raw, format=serialization.PublicFormat.Raw
        )
        return {
            "kty": "OKP",
            "crv": "Ed25519",
            "x": base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii"),
            "kid": self.kid,
            "alg": "EdDSA",
            "use": "sig",
        }


class KeyStore(Protocol):
    def active_key(self) -> SigningKey: ...

    def get(self, kid: str) -> SigningKey | None: ...

    def jwks(self) -> dict[str, Any]: ...


class InMemoryKeyStore:
    """Holds already-loaded keys; also used directly by tests."""

    def __init__(self, keys: list[SigningKey], active_kid: str | None = None) -> None:
        if not keys:
            raise SigningKeyError("At least one signing key is required")
        self._keys = {k.kid: k for k in keys}
        kid = active_kid or max(self._keys)
        if kid not in self._keys:
            raise SigningKeyError(f"Active signing key {kid!r} not found")
        self._active = self._keys[kid]

    def active_key(self) -> SigningKey:
        return self._active

    def get(self, kid: str) -> SigningKey | None:
        return self._keys.get(kid)

    def jwks(self) -> dict[str, Any]:
        return {
            "keys": [k.to_public_jwk() for k in sorted(self._keys.values(), key=lambda k: k.kid)]
        }


def load_key_store(keys_dir: Path, active_kid: str | None = None) -> InMemoryKeyStore:
    """Load every `*.pem` Ed25519 key in `keys_dir` (Factory)."""
    if not keys_dir.is_dir():
        raise SigningKeyError(
            f"Signing keys directory {keys_dir} does not exist. "
            "Run: python scripts/generate_signing_key.py"
        )
    keys: list[SigningKey] = []
    for path in sorted(keys_dir.glob("*.pem")):
        key = serialization.load_pem_private_key(path.read_bytes(), password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise SigningKeyError(f"{path.name} is not an Ed25519 private key")
        keys.append(SigningKey(kid=path.stem, private_key=key))
    if not keys:
        raise SigningKeyError(
            f"No signing keys (*.pem) in {keys_dir}. Run: python scripts/generate_signing_key.py"
        )
    return InMemoryKeyStore(keys, active_kid)
