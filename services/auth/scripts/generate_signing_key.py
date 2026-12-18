"""Generate an Ed25519 JWT signing key for the auth service.

Usage (from services/auth):
    .venv\\Scripts\\python.exe scripts\\generate_signing_key.py [--keys-dir keys]

Writes <kid>.pem (PKCS#8, unencrypted) into the keys directory, which is git-ignored.
The newest key signs new tokens; keep older keys in the directory until every token
signed with them has expired, so they stay published in the JWKS (rotation overlap).
In production, store keys in a secret manager and mount them; never commit them.
"""

import argparse
import os
import secrets
import stat
from datetime import UTC, datetime
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

DEFAULT_KEYS_DIR = Path(__file__).resolve().parents[1] / "keys"


def new_kid() -> str:
    """Sortable, unique key id: UTC timestamp + random suffix (e.g. 20261208T130501Z-3f9a1c)."""
    return f"{datetime.now(UTC):%Y%m%dT%H%M%SZ}-{secrets.token_hex(3)}"


def generate_key(keys_dir: Path) -> Path:
    keys_dir.mkdir(parents=True, exist_ok=True)
    pem = Ed25519PrivateKey.generate().private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    path = keys_dir / f"{new_kid()}.pem"
    # Create exclusively so an existing key is never overwritten.
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, stat.S_IRUSR | stat.S_IWUSR)
    with os.fdopen(fd, "wb") as fh:
        fh.write(pem)
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--keys-dir", type=Path, default=DEFAULT_KEYS_DIR)
    args = parser.parse_args()
    path = generate_key(args.keys_dir)
    print(f"Created signing key {path.stem} at {path}")


if __name__ == "__main__":
    main()
