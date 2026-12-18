from fastapi.testclient import TestClient

from app.api import rate_limits

EMAIL = "ada@example.com"


def test_login_answers_429_with_retry_after_once_the_limit_is_passed(client: TestClient) -> None:
    body = {"email": EMAIL, "password": "wrong password here"}
    for _ in range(rate_limits.LOGIN.limit):
        assert client.post("/api/v1/auth/login", json=body).status_code == 401

    response = client.post("/api/v1/auth/login", json=body)

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"
    assert int(response.headers["Retry-After"]) > 0


def test_forgot_password_is_limited_per_ip(client: TestClient) -> None:
    for _ in range(rate_limits.SEND_CODE.limit):
        response = client.post("/api/v1/auth/password/forgot", json={"email": EMAIL})
        assert response.status_code == 202

    response = client.post("/api/v1/auth/password/forgot", json={"email": EMAIL})

    assert response.status_code == 429
