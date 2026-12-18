"""Account domain errors (the caller is signed in, so these may be specific)."""

from app.core.errors import ConflictError, ForbiddenError, ValidationFailedError


class IncorrectPasswordError(ForbiddenError):
    code = "incorrect_password"

    def __init__(self) -> None:
        super().__init__("Your current password is incorrect")


class SameEmailError(ValidationFailedError):
    code = "same_email"

    def __init__(self) -> None:
        super().__init__("That is already your email address")


class EmailInUseError(ConflictError):
    code = "email_in_use"

    def __init__(self) -> None:
        super().__init__("This email address is already in use")
