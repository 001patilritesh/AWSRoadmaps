from fastapi.testclient import TestClient


def test_health_live_needs_no_token(anonymous_client: TestClient) -> None:
    response = anonymous_client.get("/api/v1/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
