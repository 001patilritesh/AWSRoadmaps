"""HTTP endpoints for authentication. Called only by the Next.js BFF, never by browsers directly."""

from fastapi import APIRouter, Depends, status

from app.api import rate_limits
from app.api.deps import ClientInfoDep
from app.modules.auth.dependencies import AuthServiceDep
from app.modules.auth.schemas import (
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.modules.auth.service import AuthResult
from app.modules.users.schemas import UserRead

router = APIRouter(prefix="/auth", tags=["auth"])

REGISTERED_MESSAGE = "If this email can be registered, your account is ready. Please sign in."


def _token_response(result: AuthResult) -> TokenResponse:
    return TokenResponse(
        access_token=result.access.token,
        expires_in=result.access.expires_in,
        refresh_token=result.refresh_token,
        refresh_expires_in=result.refresh_expires_in,
        user=UserRead.from_user(result.user),
    )


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limits.rate_limited("register", rate_limits.REGISTER))],
)
def register(payload: RegisterRequest, service: AuthServiceDep) -> MessageResponse:
    service.register(
        email=payload.email,
        password=payload.password.get_secret_value(),
        full_name=payload.full_name,
    )
    return MessageResponse(message=REGISTERED_MESSAGE)


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limits.rate_limited("login", rate_limits.LOGIN))],
)
def login(payload: LoginRequest, service: AuthServiceDep, client: ClientInfoDep) -> TokenResponse:
    result = service.login(
        email=payload.email, password=payload.password.get_secret_value(), client=client
    )
    return _token_response(result)


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, service: AuthServiceDep) -> TokenResponse:
    return _token_response(service.refresh(refresh_token=payload.refresh_token))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: LogoutRequest, service: AuthServiceDep) -> None:
    service.logout(refresh_token=payload.refresh_token)
