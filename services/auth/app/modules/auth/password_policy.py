"""Password rules shared by register, reset and change (NIST SP 800-63B: length, no composition
rules). Breached/common-password screening is added in Phase 3."""

from app.modules.auth.errors import PasswordPolicyError


def check_password_policy(password: str, *, min_length: int, max_length: int) -> None:
    if len(password) < min_length:
        raise PasswordPolicyError(f"Password must be at least {min_length} characters")
    if len(password) > max_length:
        raise PasswordPolicyError(f"Password must be at most {max_length} characters")
