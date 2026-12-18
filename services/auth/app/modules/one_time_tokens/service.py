"""Issues and checks 6-digit one-time codes.

Rules: random (`secrets`), stored as an HMAC bound to the row, single-use, purpose-bound,
short-lived (OTP_TTL_MINUTES), at most OTP_MAX_ATTEMPTS wrong guesses, and a new code of a
purpose supersedes the user's older ones. Callers own the unit of work for successful checks;
failed guesses are committed here, before raising, so a rolled-back request can't erase them.
"""

import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta

from app.core.clock import Clock, utc_now
from app.core.errors import ValidationFailedError
from app.core.unit_of_work import UnitOfWork
from app.modules.one_time_tokens.models import OneTimeToken, TokenPurpose
from app.modules.one_time_tokens.repository import OneTimeTokenRepository
from app.modules.users.models import User

CODE_DIGITS = 6


class InvalidOneTimeCodeError(ValidationFailedError):
    code = "invalid_code"

    def __init__(self) -> None:
        super().__init__("That code is invalid or has expired. Request a new one and try again.")


@dataclass(frozen=True)
class CodePolicy:
    secret: bytes
    ttl: timedelta
    max_attempts: int


class OneTimeCodeService:
    def __init__(
        self,
        repository: OneTimeTokenRepository,
        uow: UnitOfWork,
        policy: CodePolicy,
        clock: Clock = utc_now,
    ) -> None:
        self._repository = repository
        self._uow = uow
        self._policy = policy
        self._clock = clock

    @property
    def ttl_minutes(self) -> int:
        return int(self._policy.ttl.total_seconds() // 60)

    def issue(self, user: User, purpose: TokenPurpose, *, new_email: str | None = None) -> str:
        """Create a code (not committed) and return it, to be emailed after the commit."""
        now = self._clock()
        self._repository.expire_unused(user.id, purpose, now)
        code = f"{secrets.randbelow(10**CODE_DIGITS):0{CODE_DIGITS}d}"
        token_id = uuid.uuid7()
        self._repository.add(
            OneTimeToken(
                id=token_id,
                user_id=user.id,
                user=user,
                purpose=purpose,
                code_hash=self._hash(token_id, code),
                attempts=0,
                new_email=new_email,
                expires_at=now + self._policy.ttl,
            )
        )
        return code

    def verify(self, user: User | None, purpose: TokenPurpose, code: str) -> OneTimeToken:
        """Check the code and mark it used (the caller commits). Unknown user, no active code,
        and a wrong code all fail the same way, so the answer reveals nothing."""
        now = self._clock()
        token = (
            self._repository.get_active_for_update(user.id, purpose, now)
            if user is not None and user.is_active
            else None
        )
        if token is None:
            raise InvalidOneTimeCodeError()
        if not hmac.compare_digest(token.code_hash, self._hash(token.id, code)):
            token.attempts += 1
            if token.attempts >= self._policy.max_attempts:
                token.used_at = now  # burned: the user must request a new code
            self._uow.commit()
            raise InvalidOneTimeCodeError()
        token.used_at = now
        return token

    def revoke_all(self, user: User, purpose: TokenPurpose) -> None:
        self._repository.expire_unused(user.id, purpose, self._clock())

    def _hash(self, token_id: uuid.UUID, code: str) -> str:
        message = f"{token_id}:{code}".encode()
        return hmac.new(self._policy.secret, message, hashlib.sha256).hexdigest()
