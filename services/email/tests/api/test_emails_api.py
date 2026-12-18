from typing import Any

from fastapi.testclient import TestClient

from tests.fakes import RecordingSender

URL = "/api/v1/emails"
BODY: dict[str, Any] = {
    "template": "password_reset_code",
    "to": "ada@example.com",
    "data": {"name": "Ada", "code": "654321", "expires_in_minutes": 10},
}


def test_send_email_accepts_and_delivers_in_the_background(
    client: TestClient, auth_headers: dict[str, str], sender: RecordingSender
) -> None:
    response = client.post(URL, json=BODY, headers=auth_headers)

    assert response.status_code == 202
    assert response.json() == {"status": "accepted"}
    (message,) = sender.sent  # TestClient runs background tasks before returning
    assert "654321" in message.text


def test_send_email_requires_the_internal_api_key(
    client: TestClient, sender: RecordingSender
) -> None:
    missing = client.post(URL, json=BODY)
    wrong = client.post(URL, json=BODY, headers={"X-Internal-Api-Key": "x" * 40})

    assert missing.status_code == wrong.status_code == 401
    assert missing.json()["error"]["code"] == "unauthorized"
    assert sender.sent == []


def test_send_email_validates_template_and_data(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    unknown = client.post(URL, json={**BODY, "template": "phishing"}, headers=auth_headers)
    bad_code = client.post(
        URL,
        json={**BODY, "data": {**BODY["data"], "code": "12ab56"}},
        headers=auth_headers,
    )
    bad_address = client.post(URL, json={**BODY, "to": "not-an-email"}, headers=auth_headers)

    assert unknown.status_code == bad_code.status_code == bad_address.status_code == 422


def test_health_probes_need_no_key(client: TestClient) -> None:
    assert client.get("/api/v1/health/live").json() == {"status": "ok"}
    assert client.get("/api/v1/health/ready").json() == {
        "status": "ok",
        "email_backend": "console",
    }
