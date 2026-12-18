from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.modules.account.router import RESET_SENT, VERIFICATION_SENT
from tests.fakes import RecordingEmailGateway

EMAIL = "ada@example.com"
PASSWORD = "correct horse battery"
NEW_PASSWORD = "a brand new passphrase"


def _login(client: TestClient, password: str = PASSWORD) -> Any:
    return client.post("/api/v1/auth/login", json={"email": EMAIL, "password": password})


@pytest.fixture
def bearer(client: TestClient) -> dict[str, str]:
    client.post("/api/v1/auth/register", json={"email": EMAIL, "password": PASSWORD})
    return {"Authorization": f"Bearer {_login(client).json()['access_token']}"}


@pytest.mark.parametrize(
    ("path", "message"),
    [
        ("/api/v1/auth/password/forgot", RESET_SENT),
        ("/api/v1/auth/verify-email/resend", VERIFICATION_SENT),
    ],
)
def test_email_endpoints_answer_identically_for_known_and_unknown_emails(
    client: TestClient, bearer: dict[str, str], path: str, message: str
) -> None:
    known = client.post(path, json={"email": EMAIL})
    unknown = client.post(path, json={"email": "nobody@example.com"})

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json() == {"message": message}


def test_forgot_then_reset_password_with_the_code(
    client: TestClient, bearer: dict[str, str], outbox: RecordingEmailGateway
) -> None:
    client.post("/api/v1/auth/password/forgot", json={"email": EMAIL})
    code = outbox.code_sent_to(EMAIL)
    body = {"email": EMAIL, "code": code, "password": NEW_PASSWORD}

    reset = client.post("/api/v1/auth/password/reset", json=body)
    replay = client.post("/api/v1/auth/password/reset", json=body)

    assert reset.status_code == 204
    assert replay.status_code == 422
    assert replay.json()["error"]["code"] == "invalid_code"
    assert _login(client, NEW_PASSWORD).status_code == 200


@pytest.mark.parametrize("code", ["12345", "1234567", "12a456", ""])
def test_codes_must_be_six_digits(client: TestClient, code: str) -> None:
    response = client.post("/api/v1/auth/verify-email", json={"email": EMAIL, "code": code})

    assert response.status_code == 422


def test_verify_email_with_wrong_code_returns_error_envelope(client: TestClient) -> None:
    response = client.post("/api/v1/auth/verify-email", json={"email": EMAIL, "code": "123456"})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_code"


def test_change_password_requires_auth_and_current_password(
    client: TestClient, bearer: dict[str, str]
) -> None:
    body = {"current_password": "wrong password!", "new_password": NEW_PASSWORD}

    anonymous = client.post("/api/v1/auth/password/change", json=body)
    wrong = client.post("/api/v1/auth/password/change", json=body, headers=bearer)
    ok = client.post(
        "/api/v1/auth/password/change",
        json={**body, "current_password": PASSWORD},
        headers=bearer,
    )

    assert anonymous.status_code == 401
    assert wrong.status_code == 403
    assert wrong.json()["error"]["code"] == "incorrect_password"
    assert ok.status_code == 204


def test_change_email_flow(
    client: TestClient, bearer: dict[str, str], outbox: RecordingEmailGateway
) -> None:
    requested = client.post(
        "/api/v1/users/me/email",
        json={"password": PASSWORD, "new_email": "ada2@example.com"},
        headers=bearer,
    )
    code = {"code": outbox.code_sent_to("ada2@example.com")}
    anonymous = client.post("/api/v1/users/me/email/confirm", json=code)
    confirmed = client.post("/api/v1/users/me/email/confirm", json=code, headers=bearer)

    assert requested.status_code == 202
    assert anonymous.status_code == 401
    assert confirmed.status_code == 200
    assert confirmed.json()["email"] == "ada2@example.com"


def test_sessions_list_revoke_and_logout_all(client: TestClient, bearer: dict[str, str]) -> None:
    other = _login(client).json()["access_token"]

    listed = client.get("/api/v1/auth/sessions", headers=bearer).json()
    current = next(s for s in listed if s["is_current"])
    second = next(s for s in listed if not s["is_current"])
    revoked = client.delete(f"/api/v1/auth/sessions/{second['id']}", headers=bearer)
    again = client.delete(f"/api/v1/auth/sessions/{second['id']}", headers=bearer)
    from_revoked = client.get("/api/v1/auth/sessions", headers={"Authorization": f"Bearer {other}"})
    logout_all = client.post("/api/v1/auth/logout-all", headers=bearer)
    after = client.get("/api/v1/auth/sessions", headers=bearer)

    assert len(listed) == 2
    assert current["user_agent"] == "testclient"
    assert revoked.status_code == 204
    assert again.status_code == 404
    assert from_revoked.status_code == 401
    assert logout_all.status_code == 204
    assert after.status_code == 401


def test_delete_account(client: TestClient, bearer: dict[str, str]) -> None:
    wrong = client.request(
        "DELETE", "/api/v1/users/me", json={"password": "not my password"}, headers=bearer
    )
    deleted = client.request(
        "DELETE", "/api/v1/users/me", json={"password": PASSWORD}, headers=bearer
    )

    assert wrong.status_code == 403
    assert deleted.status_code == 204
    assert _login(client).status_code == 401
    assert client.get("/api/v1/users/me", headers=bearer).status_code == 401
