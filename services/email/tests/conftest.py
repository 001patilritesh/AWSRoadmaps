import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

# Settings validation runs at import; tests use a fixed key and never touch a real mail server.
API_KEY = "test-internal-api-key-0123456789abcdef"
os.environ.update({"INTERNAL_API_KEY": API_KEY, "ENVIRONMENT": "test", "EMAIL_BACKEND": "console"})

from app.main import create_app
from app.modules.emails.dependencies import get_email_service
from app.modules.emails.service import DeliveryPolicy, EmailService
from app.modules.emails.templates import RenderContext
from tests.fakes import RecordingSender

FRONTEND_URL = "http://app.test"


@pytest.fixture
def sender() -> RecordingSender:
    return RecordingSender()


@pytest.fixture
def email_service(sender: RecordingSender) -> EmailService:
    return EmailService(
        sender,
        RenderContext(frontend_url=FRONTEND_URL),
        DeliveryPolicy(attempts=3, max_wait_seconds=0),
    )


@pytest.fixture
def client(email_service: EmailService) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[get_email_service] = lambda: email_service
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def auth_headers() -> dict[str, str]:
    return {"X-Internal-Api-Key": API_KEY}
