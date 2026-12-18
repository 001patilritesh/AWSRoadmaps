"""API contract (DTOs) for account lifecycle endpoints."""

from typing import Annotated

from pydantic import BaseModel, EmailStr, Field

from app.modules.auth.schemas import Password

OneTimeCode = Annotated[str, Field(pattern=r"^\d{6}$", description="The 6-digit emailed code")]


class EmailRequest(BaseModel):
    email: EmailStr


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code: OneTimeCode


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: OneTimeCode
    password: Password


class ChangePasswordRequest(BaseModel):
    current_password: Password
    new_password: Password


class ChangeEmailRequest(BaseModel):
    password: Password
    new_email: EmailStr


class ConfirmEmailChangeRequest(BaseModel):
    code: OneTimeCode


class DeleteAccountRequest(BaseModel):
    password: Password
