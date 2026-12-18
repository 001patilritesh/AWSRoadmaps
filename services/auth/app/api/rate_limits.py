"""Per-IP rate limits for the unauthenticated auth endpoints, as FastAPI dependencies.

Limits are an HTTP concern here (who is calling, how often), so they run before the route and
never reach the services. The client IP comes from `get_client_info` (trusted proxies only).
"""

from collections.abc import Callable
from datetime import timedelta
from functools import lru_cache
from typing import Annotated

from fastapi import Depends

from app.api.deps import ClientInfoDep
from app.core.config import Settings, get_settings
from app.core.security.rate_limit import InMemoryRateLimiter, RateLimit, RateLimiter

LOGIN = RateLimit(limit=20, window=timedelta(minutes=1))
REGISTER = RateLimit(limit=10, window=timedelta(hours=1))
SEND_CODE = RateLimit(limit=10, window=timedelta(hours=1))  # resend verification, forgot password
CHECK_CODE = RateLimit(limit=30, window=timedelta(hours=1))  # verify email, reset password


@lru_cache
def get_rate_limiter() -> RateLimiter:
    return InMemoryRateLimiter()


def rate_limited(action: str, rule: RateLimit) -> Callable[..., None]:
    """A dependency that counts one `action` call from the client's IP against `rule`."""

    def check(
        client: ClientInfoDep,
        limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
        settings: Annotated[Settings, Depends(get_settings)],
    ) -> None:
        if settings.rate_limits_enabled:
            limiter.hit(f"{action}:{client.ip_address or 'unknown'}", rule)

    return check
