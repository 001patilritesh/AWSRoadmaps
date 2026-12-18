"""Auth domain errors. Messages are deliberately generic where detail would help attackers."""

from app.core.errors import ForbiddenError, UnauthorizedError, ValidationFailedError

INVALID_CREDENTIALS_MESSAGE = "Invalid email or password"


class InvalidCredentialsError(UnauthorizedError):
    code = "invalid_credentials"

    def __init__(self) -> None:
        super().__init__(INVALID_CREDENTIALS_MESSAGE)


class InvalidRefreshTokenError(UnauthorizedError):
    code = "invalid_refresh_token"

    def __init__(self) -> None:
        super().__init__("Session expired, please sign in again")


class RefreshTokenSupersededError(UnauthorizedError):
    """A refresh token was reused within the grace window: another tab/request already
    rotated it. Not an attack; the client should retry with its updated cookie."""

    code = "refresh_token_superseded"

    def __init__(self) -> None:
        super().__init__("Session was refreshed by another request, retry")


class AccountDisabledError(ForbiddenError):
    code = "account_disabled"

    def __init__(self) -> None:
        super().__init__("This account has been disabled")


class EmailNotVerifiedError(ForbiddenError):
    code = "email_not_verified"

    def __init__(self) -> None:
        super().__init__("Please verify your email address before signing in")


class RegistrationClosedError(ForbiddenError):
    code = "registration_closed"

    def __init__(self) -> None:
        super().__init__("Sign-up is currently closed")


class PasswordPolicyError(ValidationFailedError):
    code = "weak_password"
