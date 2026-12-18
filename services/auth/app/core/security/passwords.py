"""Password hashing (Strategy pattern).

`PasswordHasher` is the abstraction; `Argon2PasswordHasher` is the production strategy using
Argon2id with OWASP-recommended parameters. Changing parameters later is safe: old hashes still
verify, and `needs_rehash` tells the login flow to upgrade them.
"""

from typing import Protocol

from argon2 import PasswordHasher as _Argon2
from argon2 import Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

# OWASP Password Storage Cheat Sheet (Argon2id): m = 19 MiB, t = 2, p = 1
ARGON2_TIME_COST = 2
ARGON2_MEMORY_COST_KIB = 19 * 1024
ARGON2_PARALLELISM = 1


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str: ...

    def verify(self, password_hash: str, password: str) -> bool: ...

    def needs_rehash(self, password_hash: str) -> bool: ...

    def verify_dummy(self, password: str) -> None:
        """Burn the same CPU as a real verify, for unknown accounts (timing-attack defence)."""
        ...


class Argon2PasswordHasher:
    def __init__(
        self,
        *,
        time_cost: int = ARGON2_TIME_COST,
        memory_cost: int = ARGON2_MEMORY_COST_KIB,
        parallelism: int = ARGON2_PARALLELISM,
    ) -> None:
        self._argon2 = _Argon2(
            time_cost=time_cost,
            memory_cost=memory_cost,
            parallelism=parallelism,
            type=Type.ID,
        )
        # A real hash of a random value, so dummy verification costs exactly as much as a real one.
        self._dummy_hash = self._argon2.hash("dummy-password-for-timing-equalisation")

    def hash(self, password: str) -> str:
        return self._argon2.hash(password)

    def verify(self, password_hash: str, password: str) -> bool:
        try:
            return self._argon2.verify(password_hash, password)
        except VerifyMismatchError, VerificationError, InvalidHashError:
            return False

    def needs_rehash(self, password_hash: str) -> bool:
        try:
            return self._argon2.check_needs_rehash(password_hash)
        except InvalidHashError:
            return True

    def verify_dummy(self, password: str) -> None:
        self.verify(self._dummy_hash, password)
