from pathlib import Path

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from scripts.generate_signing_key import generate_key


def test_generate_key_writes_a_usable_ed25519_key(tmp_path: Path) -> None:
    path = generate_key(tmp_path)

    key = serialization.load_pem_private_key(path.read_bytes(), password=None)
    assert isinstance(key, Ed25519PrivateKey)
    token = jwt.encode({"sub": "x"}, key, algorithm="EdDSA", headers={"kid": path.stem})
    claims = jwt.decode(token, key.public_key(), algorithms=["EdDSA"])
    assert claims == {"sub": "x"}
    assert jwt.get_unverified_header(token)["kid"] == path.stem


def test_generate_key_never_overwrites_and_ids_are_unique(tmp_path: Path) -> None:
    first = generate_key(tmp_path)
    second = generate_key(tmp_path)

    assert first != second
    assert len(list(tmp_path.glob("*.pem"))) == 2
