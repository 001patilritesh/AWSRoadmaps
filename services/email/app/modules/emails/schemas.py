"""API contract (DTOs): one request shape per template, discriminated by `template`.

Callers send data, never markup: this service owns how every email looks.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field

OneTimeCode = Annotated[str, Field(pattern=r"^\d{6}$")]
Name = Annotated[str | None, Field(default=None, max_length=200)]


class CodeData(BaseModel):
    name: Name = None
    code: OneTimeCode
    expires_in_minutes: int = Field(ge=1, le=1440)


class NameData(BaseModel):
    name: Name = None


class EmailChangedData(BaseModel):
    name: Name = None
    new_email: EmailStr


class VerificationCodeEmail(BaseModel):
    template: Literal["verification_code"]
    to: EmailStr
    data: CodeData


class PasswordResetCodeEmail(BaseModel):
    template: Literal["password_reset_code"]
    to: EmailStr
    data: CodeData


class EmailChangeCodeEmail(BaseModel):
    template: Literal["email_change_code"]
    to: EmailStr
    data: CodeData


class ExistingAccountEmail(BaseModel):
    template: Literal["existing_account"]
    to: EmailStr
    data: NameData


class PasswordChangedEmail(BaseModel):
    template: Literal["password_changed"]
    to: EmailStr
    data: NameData


class EmailChangedEmail(BaseModel):
    template: Literal["email_changed"]
    to: EmailStr
    data: EmailChangedData


class AccountDeletedEmail(BaseModel):
    template: Literal["account_deleted"]
    to: EmailStr
    data: NameData


SendEmailRequest = Annotated[
    VerificationCodeEmail
    | PasswordResetCodeEmail
    | EmailChangeCodeEmail
    | ExistingAccountEmail
    | PasswordChangedEmail
    | EmailChangedEmail
    | AccountDeletedEmail,
    Field(discriminator="template"),
]


class AcceptedResponse(BaseModel):
    status: Literal["accepted"] = "accepted"
