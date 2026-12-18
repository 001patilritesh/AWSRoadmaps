"""API contract (DTOs) for authentication. Passwords are SecretStr: never shown in reprs/logs."""

from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, SecretStr

from app.modules.users.schemas import UserRead

# Hard ceiling against oversized payloads; the real policy (12 to 128) is enforced by the service.
Password = Annotated[SecretStr, Field(min_length=1, max_length=1024)]
OpaqueToken = Annotated[str, Field(min_length=20, max_length=200)]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: Password
    full_name: str | None = Field(default=None, max_length=200)


class LoginRequest(BaseModel):
    email: EmailStr
    password: Password


class RefreshRequest(BaseModel):
    refresh_token: OpaqueToken


class LogoutRequest(BaseModel):
    refresh_token: OpaqueToken


class MessageResponse(BaseModel):
    message: str


class TokenResponse(BaseModel):
    """Returned only to the BFF, which moves the tokens into httpOnly cookies."""

    token_type: Literal["Bearer"] = "Bearer"
    access_token: str
    expires_in: int
    refresh_token: str
    refresh_expires_in: int
    user: UserRead
