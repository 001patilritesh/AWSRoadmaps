"""Rate limiting for unauthenticated endpoints (login, sign-up, codes): plan §3 "Brute force".

`RateLimiter` is the Protocol; `InMemoryRateLimiter` keeps fixed-window counters in this process,
which is enough for one auth-service process. A shared store (Postgres or Redis) is a new class
behind the same Protocol when the service runs more than one process.
"""

import math
import threading
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from fastapi import status

from app.core.clock import Clock, utc_now
from app.core.errors import DomainError

# Past this many keys, windows that ended over an hour ago are dropped (bounded memory).
MAX_TRACKED_KEYS = 10_000


class TooManyRequestsError(DomainError):
    code = "rate_limited"
    status_code = status.HTTP_429_TOO_MANY_REQUESTS

    def __init__(self, retry_after_seconds: int) -> None:
        super().__init__("Too many attempts. Please wait a moment and try again.")
        self.retry_after_seconds = retry_after_seconds

    def response_headers(self) -> dict[str, str]:
        return {"Retry-After": str(self.retry_after_seconds)}


@dataclass(frozen=True)
class RateLimit:
    """At most `limit` calls per `window` for one key (e.g. one action from one IP)."""

    limit: int
    window: timedelta


class RateLimiter(Protocol):
    def hit(self, key: str, rule: RateLimit) -> None:
        """Count one call; raise `TooManyRequestsError` once the rule's limit is passed."""
        ...


class InMemoryRateLimiter:
    """Fixed-window counters in a dict, guarded by a lock (FastAPI runs sync routes in threads)."""

    def __init__(self, clock: Clock = utc_now) -> None:
        self._clock = clock
        self._windows: dict[str, tuple[datetime, int]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str, rule: RateLimit) -> None:
        now = self._clock()
        with self._lock:
            self._forget_expired(now, rule.window)
            started, count = self._windows.get(key, (now, 0))
            if now - started >= rule.window:
                started, count = now, 0
            if count >= rule.limit:
                retry_after = (started + rule.window - now).total_seconds()
                raise TooManyRequestsError(max(1, math.ceil(retry_after)))
            self._windows[key] = (started, count + 1)

    def _forget_expired(self, now: datetime, window: timedelta) -> None:
        if len(self._windows) < MAX_TRACKED_KEYS:
            return
        self._windows = {
            k: v for k, v in self._windows.items() if now - v[0] < max(window, timedelta(hours=1))
        }
