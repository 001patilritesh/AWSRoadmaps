"""Client for the email service (Adapter pattern over HTTP).

The auth service sends data (template name + values); the email service owns rendering and
delivery and answers `202` immediately, so this call is fast and its timing is uniform.
"""

from collections.abc import Mapping
from typing import Protocol

import httpx

API_KEY_HEADER = "X-Internal-Api-Key"


class EmailDeliveryError(Exception):
    """The email service did not accept the request."""


class EmailGateway(Protocol):
    def send(self, template: str, to: str, data: Mapping[str, object]) -> None:
        """Ask for one email to be sent. Raises `EmailDeliveryError` if it was not accepted."""
        ...


class HttpEmailGateway:
    def __init__(
        self,
        base_url: str,
        api_key: str,
        *,
        timeout_seconds: float,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._client = httpx.Client(
            base_url=base_url.rstrip("/"),
            headers={API_KEY_HEADER: api_key},
            timeout=timeout_seconds,
            transport=transport,
        )

    def send(self, template: str, to: str, data: Mapping[str, object]) -> None:
        try:
            response = self._client.post(
                "/api/v1/emails", json={"template": template, "to": to, "data": dict(data)}
            )
        except httpx.HTTPError as exc:
            raise EmailDeliveryError(f"Email service unreachable: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.ACCEPTED:
            raise EmailDeliveryError(f"Email service answered {response.status_code}")
