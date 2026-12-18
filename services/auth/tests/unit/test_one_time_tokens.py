import uuid

import pytest

from app.modules.one_time_tokens.models import TokenPurpose
from app.modules.one_time_tokens.service import InvalidOneTimeCodeError, OneTimeCodeService
from app.modules.users.models import User
from tests.fakes import FakeUnitOfWork, FrozenClock, InMemoryOneTimeTokenRepository


def _user(*, is_active: bool = True) -> User:
    return User(id=uuid.uuid7(), email="ada@example.com", password_hash="x", is_active=is_active)


def _wrong(code: str) -> str:
    return f"{(int(code) + 1) % 1_000_000:06d}"


def test_issue_returns_six_digits_and_stores_only_a_keyed_hash(
    codes: OneTimeCodeService, one_time_repo: InMemoryOneTimeTokenRepository
) -> None:
    code = codes.issue(_user(), TokenPurpose.RESET_PASSWORD)

    (stored,) = one_time_repo.tokens
    assert len(code) == 6
    assert code.isdigit()
    assert code not in stored.code_hash
    assert len(stored.code_hash) == 64


def test_same_code_hashes_differently_per_token(
    codes: OneTimeCodeService, one_time_repo: InMemoryOneTimeTokenRepository
) -> None:
    first, second = _user(), _user()
    codes.issue(first, TokenPurpose.VERIFY_EMAIL)
    codes.issue(second, TokenPurpose.VERIFY_EMAIL)

    a, b = one_time_repo.tokens
    assert codes._hash(a.id, "123456") != codes._hash(b.id, "123456")


def test_verify_accepts_the_code_once(codes: OneTimeCodeService) -> None:
    user = _user()
    code = codes.issue(user, TokenPurpose.VERIFY_EMAIL)

    token = codes.verify(user, TokenPurpose.VERIFY_EMAIL, code)

    assert token.used_at is not None
    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(user, TokenPurpose.VERIFY_EMAIL, code)


def test_code_is_bound_to_its_purpose(codes: OneTimeCodeService) -> None:
    user = _user()
    code = codes.issue(user, TokenPurpose.VERIFY_EMAIL)

    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(user, TokenPurpose.RESET_PASSWORD, code)


def test_code_is_bound_to_its_user(codes: OneTimeCodeService) -> None:
    owner, other = _user(), _user()
    code = codes.issue(owner, TokenPurpose.RESET_PASSWORD)
    codes.issue(other, TokenPurpose.RESET_PASSWORD)

    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(other, TokenPurpose.RESET_PASSWORD, code)


def test_code_expires(codes: OneTimeCodeService, clock: FrozenClock) -> None:
    user = _user()
    code = codes.issue(user, TokenPurpose.RESET_PASSWORD)
    clock.advance(minutes=10)

    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(user, TokenPurpose.RESET_PASSWORD, code)


def test_wrong_guesses_are_committed_and_burn_the_code_after_five(
    codes: OneTimeCodeService, uow: FakeUnitOfWork
) -> None:
    user = _user()
    code = codes.issue(user, TokenPurpose.RESET_PASSWORD)

    for _ in range(5):
        with pytest.raises(InvalidOneTimeCodeError):
            codes.verify(user, TokenPurpose.RESET_PASSWORD, _wrong(code))

    assert uow.commits == 5  # each failed guess survives the request's rollback
    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(user, TokenPurpose.RESET_PASSWORD, code)  # right code, too late


def test_a_wrong_guess_leaves_the_code_usable_below_the_limit(codes: OneTimeCodeService) -> None:
    user = _user()
    code = codes.issue(user, TokenPurpose.VERIFY_EMAIL)

    with pytest.raises(InvalidOneTimeCodeError):
        codes.verify(user, TokenPurpose.VERIFY_EMAIL, _wrong(code))

    codes.verify(user, TokenPurpose.VERIFY_EMAIL, code)


def test_new_code_supersedes_older_ones_of_the_same_purpose(codes: OneTimeCodeService) -> None:
    user = _user()
    old = codes.issue(user, TokenPurpose.RESET_PASSWORD)
    verify = codes.issue(user, TokenPurpose.VERIFY_EMAIL)
    new = codes.issue(user, TokenPurpose.RESET_PASSWORD)

    if old != new:  # a 1-in-a-million collision would make this check meaningless
        with pytest.raises(InvalidOneTimeCodeError):
            codes.verify(user, TokenPurpose.RESET_PASSWORD, old)
    codes.verify(user, TokenPurpose.RESET_PASSWORD, new)
    codes.verify(user, TokenPurpose.VERIFY_EMAIL, verify)


@pytest.mark.parametrize("user", [None, _user(is_active=False)])
def test_unknown_or_disabled_user_fails_like_a_wrong_code(
    codes: OneTimeCodeService, user: User | None
) -> None:
    with pytest.raises(InvalidOneTimeCodeError, match="invalid or has expired"):
        codes.verify(user, TokenPurpose.RESET_PASSWORD, "123456")
