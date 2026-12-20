import os
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient

# Tests never touch a real database; a placeholder URL satisfies Settings validation.
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test:test@localhost:5432/test")

from app.core.security.dependencies import get_jwt_verifier
from app.core.security.jwt_verifier import JwtVerifier
from app.main import create_app
from app.modules.lab_notes.dependencies import get_lab_note_service
from app.modules.lab_notes.service import LabNoteService
from app.modules.progress.dependencies import get_progress_service
from app.modules.progress.service import ProgressService
from tests.fakes import (
    TEST_AUDIENCE,
    TEST_ISSUER,
    TEST_KID,
    FakeClock,
    FakeUnitOfWork,
    InMemoryLabNoteRepository,
    InMemoryProgressRepository,
    StaticKeyResolver,
    TokenFactory,
)

USER_A = uuid.UUID("01900000-0000-7000-8000-00000000000a")
USER_B = uuid.UUID("01900000-0000-7000-8000-00000000000b")
#: A Thursday afternoon in UTC.
NOW = datetime(2026, 12, 17, 15, 30, tzinfo=UTC)


@pytest.fixture
def repository() -> InMemoryProgressRepository:
    return InMemoryProgressRepository()


@pytest.fixture
def uow() -> FakeUnitOfWork:
    return FakeUnitOfWork()


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock(NOW)


@pytest.fixture
def service(
    repository: InMemoryProgressRepository, uow: FakeUnitOfWork, clock: FakeClock
) -> ProgressService:
    return ProgressService(repository=repository, uow=uow, clock=clock)


@pytest.fixture
def lab_notes(uow: FakeUnitOfWork) -> LabNoteService:
    return LabNoteService(repository=InMemoryLabNoteRepository(), uow=uow)


@pytest.fixture(scope="session")
def tokens() -> TokenFactory:
    return TokenFactory(Ed25519PrivateKey.generate())


@pytest.fixture
def verifier(tokens: TokenFactory) -> JwtVerifier:
    resolver = StaticKeyResolver({TEST_KID: tokens.private_key.public_key()})
    return JwtVerifier(resolver, issuer=TEST_ISSUER, audience=TEST_AUDIENCE)


@pytest.fixture
def anonymous_client(
    service: ProgressService, lab_notes: LabNoteService, verifier: JwtVerifier
) -> Iterator[TestClient]:
    """A client with no credentials; the real `get_current_principal` runs on every request."""
    app = create_app()
    app.dependency_overrides[get_progress_service] = lambda: service
    app.dependency_overrides[get_lab_note_service] = lambda: lab_notes
    app.dependency_overrides[get_jwt_verifier] = lambda: verifier
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client(anonymous_client: TestClient, tokens: TokenFactory) -> TestClient:
    """Authenticated as USER_A."""
    anonymous_client.headers["Authorization"] = f"Bearer {tokens.mint(USER_A)}"
    return anonymous_client


@pytest.fixture
def auth_b(tokens: TokenFactory) -> dict[str, str]:
    """Headers authenticating a second user, USER_B."""
    return {"Authorization": f"Bearer {tokens.mint(USER_B)}"}
