from datetime import timedelta

import pytest

from app.core.security.rate_limit import InMemoryRateLimiter, RateLimit, TooManyRequestsError
from tests.fakes import FrozenClock

RULE = RateLimit(limit=3, window=timedelta(minutes=1))


def test_hit_under_the_limit_passes() -> None:
    limiter = InMemoryRateLimiter(FrozenClock())

    for _ in range(RULE.limit):
        limiter.hit("login:1.2.3.4", RULE)


def test_hit_over_the_limit_raises_with_retry_after() -> None:
    clock = FrozenClock()
    limiter = InMemoryRateLimiter(clock)
    for _ in range(RULE.limit):
        limiter.hit("login:1.2.3.4", RULE)
    clock.advance(seconds=20)

    with pytest.raises(TooManyRequestsError) as caught:
        limiter.hit("login:1.2.3.4", RULE)

    assert caught.value.retry_after_seconds == 40
    assert caught.value.response_headers() == {"Retry-After": "40"}


def test_hit_counts_each_key_on_its_own() -> None:
    limiter = InMemoryRateLimiter(FrozenClock())
    for _ in range(RULE.limit):
        limiter.hit("login:1.2.3.4", RULE)

    limiter.hit("login:5.6.7.8", RULE)
    limiter.hit("register:1.2.3.4", RULE)


def test_hit_after_the_window_starts_counting_again() -> None:
    clock = FrozenClock()
    limiter = InMemoryRateLimiter(clock)
    for _ in range(RULE.limit):
        limiter.hit("login:1.2.3.4", RULE)
    clock.advance(minutes=1)

    limiter.hit("login:1.2.3.4", RULE)
