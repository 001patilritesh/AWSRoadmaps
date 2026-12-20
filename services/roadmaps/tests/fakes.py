"""Test doubles that honour the production Protocols (Liskov substitution)."""

import time
import uuid
from collections.abc import Sequence
from datetime import UTC, date, datetime
from typing import Any
from zoneinfo import ZoneInfo

import jwt
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from app.core.security.jwt_verifier import ACCESS_TOKEN_TYPE, ALGORITHM
from app.modules.lab_notes.models import LabNote
from app.modules.progress.models import ExploredService
from app.modules.progress.repository import RoadmapTotals

TEST_ISSUER = "http://auth.test"
TEST_AUDIENCE = "awsroadmaps-api"
TEST_KID = "test-key"


class InMemoryProgressRepository:
    def __init__(self) -> None:
        self._rows: dict[tuple[uuid.UUID, str, str], ExploredService] = {}
        self._next_id = 1

    def list_for_roadmap(self, owner_id: uuid.UUID, roadmap_id: str) -> Sequence[ExploredService]:
        rows = [
            r for r in self._rows.values() if (r.owner_id, r.roadmap_id) == (owner_id, roadmap_id)
        ]
        return sorted(rows, key=lambda r: (r.explored_at, r.id))

    def ensure(
        self, owner_id: uuid.UUID, roadmap_id: str, service_id: str, explored_at: datetime
    ) -> ExploredService:
        key = (owner_id, roadmap_id, service_id)
        if key not in self._rows:
            now = datetime.now(UTC)
            self._rows[key] = ExploredService(
                id=self._next_id,
                owner_id=owner_id,
                roadmap_id=roadmap_id,
                service_id=service_id,
                explored_at=explored_at,
                created_at=now,
                updated_at=now,
            )
            self._next_id += 1
        return self._rows[key]

    def remove(self, owner_id: uuid.UUID, roadmap_id: str, service_id: str) -> bool:
        return self._rows.pop((owner_id, roadmap_id, service_id), None) is not None

    def totals(self, owner_id: uuid.UUID) -> Sequence[RoadmapTotals]:
        by_roadmap: dict[str, list[ExploredService]] = {}
        for row in self._rows.values():
            if row.owner_id == owner_id:
                by_roadmap.setdefault(row.roadmap_id, []).append(row)
        return [
            RoadmapTotals(rid, len(rows), max(r.explored_at for r in rows))
            for rid, rows in sorted(by_roadmap.items())
        ]

    def count_by_day(
        self, owner_id: uuid.UUID, *, start: datetime, end: datetime, timezone: str
    ) -> dict[date, int]:
        zone = ZoneInfo(timezone)
        counts: dict[date, int] = {}
        for row in self._rows.values():
            if row.owner_id == owner_id and start <= row.explored_at < end:
                day = row.explored_at.astimezone(zone).date()
                counts[day] = counts.get(day, 0) + 1
        return counts


class InMemoryLabNoteRepository:
    def __init__(self) -> None:
        self._rows: dict[tuple[uuid.UUID, str], LabNote] = {}
        self._next_id = 1

    def get(self, owner_id: uuid.UUID, service_id: str) -> LabNote | None:
        return self._rows.get((owner_id, service_id))

    def save(self, owner_id: uuid.UUID, service_id: str, content: str) -> LabNote:
        now = datetime.now(UTC)
        note = self._rows.get((owner_id, service_id))
        if note is None:
            note = LabNote(
                id=self._next_id,
                owner_id=owner_id,
                service_id=service_id,
                content=content,
                created_at=now,
                updated_at=now,
            )
            self._rows[(owner_id, service_id)] = note
            self._next_id += 1
        else:
            note.content = content
            note.updated_at = now
        return note

    def remove(self, owner_id: uuid.UUID, service_id: str) -> bool:
        return self._rows.pop((owner_id, service_id), None) is not None


class FakeUnitOfWork:
    def __init__(self) -> None:
        self.commits = 0
        self.rollbacks = 0

    def commit(self) -> None:
        self.commits += 1

    def rollback(self) -> None:
        self.rollbacks += 1


class FakeClock:
    """A clock the test moves by hand."""

    def __init__(self, now: datetime) -> None:
        self.now = now

    def __call__(self) -> datetime:
        return self.now


class StaticKeyResolver:
    """`SigningKeyResolver` backed by a fixed dict instead of a JWKS endpoint."""

    def __init__(self, keys: dict[str, Ed25519PublicKey]) -> None:
        self._keys = keys

    def public_key_for(self, kid: str) -> Ed25519PublicKey | None:
        return self._keys.get(kid)


class TokenFactory:
    """Mints access tokens shaped exactly like the auth service's, for tests."""

    def __init__(self, private_key: Ed25519PrivateKey, kid: str = TEST_KID) -> None:
        self.private_key = private_key
        self.kid = kid

    def claims(self, user_id: uuid.UUID, **overrides: Any) -> dict[str, Any]:
        now = int(time.time())
        claims: dict[str, Any] = {
            "iss": TEST_ISSUER,
            "aud": [TEST_AUDIENCE],
            "sub": str(user_id),
            "sid": str(uuid.uuid7()),
            "roles": ["user"],
            "email_verified": True,
            "iat": now,
            "nbf": now,
            "exp": now + 900,
            "jti": str(uuid.uuid4()),
        }
        claims.update(overrides)
        return claims

    def mint(
        self,
        user_id: uuid.UUID,
        *,
        headers: dict[str, Any] | None = None,
        **overrides: Any,
    ) -> str:
        header = {"typ": ACCESS_TOKEN_TYPE, "kid": self.kid, **(headers or {})}
        return jwt.encode(
            self.claims(user_id, **overrides), self.private_key, ALGORITHM, headers=header
        )
