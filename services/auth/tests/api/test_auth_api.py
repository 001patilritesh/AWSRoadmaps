from typing import Any

from fastapi.testclient import TestClient

from app.modules.auth.router import REGISTERED_MESSAGE

EMAIL = "ada@example.com"
PASSWORD = "correct horse battery"


def _register(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> Any:
    return client.post("/api/v1/auth/register", json={"email": email, "password": password})


def _login(client: TestClient, password: str = PASSWORD) -> Any:
    return client.post("/api/v1/auth/login", json={"email": EMAIL, "password": password})


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_gives_identical_response_for_new_and_existing_email(client: TestClient) -> None:
    first = _register(client)
    second = _register(client)

    assert first.status_code == second.status_code == 202
    assert first.json() == second.json() == {"message": REGISTERED_MESSAGE}


def test_register_validates_email_and_password(client: TestClient) -> None:
    bad_email = _register(client, email="not-an-email")
    weak = _register(client, password="short")

    assert bad_email.status_code == 422
    assert weak.status_code == 422
    assert weak.json()["error"]["code"] == "weak_password"


def test_login_returns_tokens_and_profile_without_secrets(client: TestClient) -> None:
    _register(client)

    response = _login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "Bearer"
    assert body["expires_in"] == 900
    assert body["refresh_expires_in"] > 0
    assert body["user"]["email"] == EMAIL
    assert body["user"]["roles"] == ["user"]
    assert "password" not in response.text
    assert "password_hash" not in response.text


def test_login_failure_uses_error_envelope_and_www_authenticate(client: TestClient) -> None:
    _register(client)

    response = _login(client, password="wrong password!!")

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert response.json() == {
        "error": {"code": "invalid_credentials", "message": "Invalid email or password"}
    }


def test_me_requires_a_valid_bearer_token(client: TestClient) -> None:
    _register(client)
    token = _login(client).json()["access_token"]

    assert client.get("/api/v1/users/me").status_code == 401
    assert client.get("/api/v1/users/me", headers=_bearer("garbage")).status_code == 401
    me = client.get("/api/v1/users/me", headers=_bearer(token))
    assert me.status_code == 200
    assert me.json()["email"] == EMAIL


def test_patch_me_updates_full_name(client: TestClient) -> None:
    _register(client)
    token = _login(client).json()["access_token"]

    response = client.patch(
        "/api/v1/users/me", headers=_bearer(token), json={"full_name": "  Ada Lovelace "}
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "Ada Lovelace"


def test_refresh_then_logout_flow(client: TestClient) -> None:
    _register(client)
    refresh_token = _login(client).json()["refresh_token"]

    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert refreshed.status_code == 200
    new_refresh = refreshed.json()["refresh_token"]
    assert new_refresh != refresh_token

    assert (
        client.post("/api/v1/auth/logout", json={"refresh_token": new_refresh}).status_code == 204
    )
    after = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert after.status_code == 401
    assert after.json()["error"]["code"] == "invalid_refresh_token"


def test_jwks_is_public_and_cacheable(client: TestClient) -> None:
    response = client.get("/.well-known/jwks.json")

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "public, max-age=300"
    (key,) = response.json()["keys"]
    assert {"kty", "crv", "x", "kid", "alg", "use"} == key.keys()


def test_auth_responses_are_never_cached(client: TestClient) -> None:
    _register(client)

    response = _login(client)

    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
