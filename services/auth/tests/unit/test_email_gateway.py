import json

import httpx
import pytest

from app.adapters.email_service import EmailDeliveryError, HttpEmailGateway

KEY = "k" * 40


def _gateway(handler: httpx.MockTransport) -> HttpEmailGateway:
    return HttpEmailGateway("http://email.test/", KEY, timeout_seconds=1, transport=handler)


def test_gateway_posts_template_and_data_with_the_api_key() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(202, json={"status": "accepted"})

    _gateway(httpx.MockTransport(handler)).send(
        "verification_code", "ada@example.com", {"code": "123456"}
    )

    (request,) = seen
    assert str(request.url) == "http://email.test/api/v1/emails"
    assert request.headers["X-Internal-Api-Key"] == KEY
    assert json.loads(request.content) == {
        "template": "verification_code",
        "to": "ada@example.com",
        "data": {"code": "123456"},
    }


@pytest.mark.parametrize("status", [401, 422, 503])
def test_gateway_raises_when_not_accepted(status: int) -> None:
    gateway = _gateway(httpx.MockTransport(lambda _: httpx.Response(status)))

    with pytest.raises(EmailDeliveryError, match=str(status)):
        gateway.send("password_changed", "ada@example.com", {})


def test_gateway_raises_when_unreachable() -> None:
    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(EmailDeliveryError, match="unreachable"):
        _gateway(httpx.MockTransport(refuse)).send("password_changed", "ada@example.com", {})
