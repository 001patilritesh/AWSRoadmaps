import pytest
from fastapi.testclient import TestClient

from app.modules.lab_notes.schemas import MAX_CONTENT_LENGTH

VPC = "/api/v1/lab-notes/vpc"


def test_get_lab_note_without_one_returns_404_envelope(client: TestClient) -> None:
    response = client.get(VPC)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_put_lab_note_saves_and_returns_it(client: TestClient) -> None:
    response = client.put(VPC, json={"content": "<p><mark>mine</mark></p>"})

    assert response.status_code == 200
    assert response.json()["service_id"] == "vpc"
    assert client.get(VPC).json()["content"] == "<p><mark>mine</mark></p>"


def test_delete_lab_note_returns_204_and_restores_the_original(client: TestClient) -> None:
    client.put(VPC, json={"content": "<p>mine</p>"})

    response = client.delete(VPC)

    assert response.status_code == 204
    assert client.get(VPC).status_code == 404


def test_lab_notes_are_isolated_between_users(client: TestClient, auth_b: dict[str, str]) -> None:
    client.put(VPC, json={"content": "<p>user a</p>"})

    other_get = client.get(VPC, headers=auth_b)
    client.delete(VPC, headers=auth_b)

    assert other_get.status_code == 404
    assert client.get(VPC).json()["content"] == "<p>user a</p>"


@pytest.mark.parametrize("content", ["", "x" * (MAX_CONTENT_LENGTH + 1)])
def test_put_lab_note_rejects_empty_or_oversized_content(client: TestClient, content: str) -> None:
    response = client.put(VPC, json={"content": content})

    assert response.status_code == 422


def test_lab_notes_require_a_token(anonymous_client: TestClient) -> None:
    response = anonymous_client.get(VPC)

    assert response.status_code == 401


def test_lab_notes_reject_ids_outside_the_catalog_format(client: TestClient) -> None:
    response = client.put("/api/v1/lab-notes/VPC", json={"content": "x"})

    assert response.status_code == 422
