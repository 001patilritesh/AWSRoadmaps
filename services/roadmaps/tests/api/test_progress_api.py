import uuid

import pytest
from fastapi.testclient import TestClient

from tests.fakes import TokenFactory

PROGRESS = "/api/v1/progress"
IAM = f"{PROGRESS}/dva-c03/services/iam"


def test_mark_explored_returns_the_service(client: TestClient) -> None:
    response = client.put(IAM)

    assert response.status_code == 200
    body = response.json()
    assert body["service_id"] == "iam"
    assert body["explored_at"].startswith("2026-12-17T15:30:00")


def test_get_progress_lists_explored_services(client: TestClient) -> None:
    client.put(IAM)
    client.put(f"{PROGRESS}/dva-c03/services/sts")

    response = client.get(f"{PROGRESS}/dva-c03")

    assert response.status_code == 200
    assert response.json()["roadmap_id"] == "dva-c03"
    assert [e["service_id"] for e in response.json()["explored"]] == ["iam", "sts"]


def test_unmark_explored_returns_204_and_is_idempotent(client: TestClient) -> None:
    client.put(IAM)

    first = client.delete(IAM)
    second = client.delete(IAM)

    assert (first.status_code, second.status_code) == (204, 204)
    assert first.content == b""
    assert client.get(f"{PROGRESS}/dva-c03").json()["explored"] == []


def test_list_progress_summarizes_roadmaps(client: TestClient) -> None:
    client.put(IAM)

    response = client.get(PROGRESS)

    assert response.status_code == 200
    assert [(s["roadmap_id"], s["explored_count"]) for s in response.json()] == [("dva-c03", 1)]


def test_progress_is_isolated_between_users(client: TestClient, auth_b: dict[str, str]) -> None:
    client.put(IAM)

    other = client.get(f"{PROGRESS}/dva-c03", headers=auth_b)
    other_delete = client.delete(IAM, headers=auth_b)

    assert other.json()["explored"] == []
    assert other_delete.status_code == 204
    assert [e["service_id"] for e in client.get(f"{PROGRESS}/dva-c03").json()["explored"]] == [
        "iam"
    ]


@pytest.mark.parametrize("bad_id", ["DVA-C03", "dva_c03", "a" * 65, "x%20y"])
def test_mark_explored_rejects_ids_outside_the_catalog_format(
    client: TestClient, bad_id: str
) -> None:
    response = client.put(f"{PROGRESS}/{bad_id}/services/iam")

    assert response.status_code == 422


def test_activity_counts_days_in_the_requested_time_zone(client: TestClient) -> None:
    client.put(IAM)

    response = client.get("/api/v1/activity", params={"tz": "Europe/Berlin"})

    assert response.status_code == 200
    body = response.json()
    assert body["timezone"] == "Europe/Berlin"
    assert body["end"] == "2026-12-17"
    assert body["days"] == [{"date": "2026-12-17", "count": 1}]
    assert body["total"] == 1


def test_activity_unknown_time_zone_returns_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/activity", params={"tz": "Mars/Olympus"})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_failed"


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", PROGRESS),
        ("GET", f"{PROGRESS}/dva-c03"),
        ("PUT", IAM),
        ("DELETE", IAM),
        ("GET", "/api/v1/activity"),
    ],
)
def test_every_progress_route_requires_a_token(
    anonymous_client: TestClient, method: str, path: str
) -> None:
    response = anonymous_client.request(method, path)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_expired_token_is_rejected(anonymous_client: TestClient, tokens: TokenFactory) -> None:
    token = tokens.mint(uuid.uuid4(), exp=1, nbf=0, iat=0)

    response = anonymous_client.get(PROGRESS, headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
