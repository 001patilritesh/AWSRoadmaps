"""HTTP endpoints for the account lifecycle. Translation only: request → service → response."""

from fastapi import APIRouter, Depends, status

from app.api import rate_limits
from app.core.security.dependencies import CurrentClaims
from app.modules.account.dependencies import AccountServiceDep
from app.modules.account.schemas import (
    ChangeEmailRequest,
    ChangePasswordRequest,
    ConfirmEmailChangeRequest,
    DeleteAccountRequest,
    EmailRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
)
from app.modules.auth.schemas import MessageResponse
from app.modules.users.schemas import UserRead

router = APIRouter(tags=["account"])

VERIFICATION_SENT = "If this account needs verifying, we've sent a new code."
RESET_SENT = "If an account exists for this email, we've sent a code to reset the password."
EMAIL_CHANGE_SENT = "Check the new address for a 6-digit confirmation code."


@router.post(
    "/auth/verify-email",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limits.rate_limited("verify_email", rate_limits.CHECK_CODE))],
)
def verify_email(payload: VerifyEmailRequest, service: AccountServiceDep) -> None:
    service.verify_email(payload.email, payload.code)


@router.post(
    "/auth/verify-email/resend",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limits.rate_limited("send_code", rate_limits.SEND_CODE))],
)
def resend_verification(payload: EmailRequest, service: AccountServiceDep) -> MessageResponse:
    service.resend_verification(payload.email)
    return MessageResponse(message=VERIFICATION_SENT)


@router.post(
    "/auth/password/forgot",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limits.rate_limited("send_code", rate_limits.SEND_CODE))],
)
def forgot_password(payload: EmailRequest, service: AccountServiceDep) -> MessageResponse:
    service.forgot_password(payload.email)
    return MessageResponse(message=RESET_SENT)


@router.post(
    "/auth/password/reset",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limits.rate_limited("reset_password", rate_limits.CHECK_CODE))],
)
def reset_password(payload: ResetPasswordRequest, service: AccountServiceDep) -> None:
    service.reset_password(payload.email, payload.code, payload.password.get_secret_value())


@router.post("/auth/password/change", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest, claims: CurrentClaims, service: AccountServiceDep
) -> None:
    service.change_password(
        claims.user_id,
        claims.session_id,
        current_password=payload.current_password.get_secret_value(),
        new_password=payload.new_password.get_secret_value(),
    )


@router.post(
    "/users/me/email", response_model=MessageResponse, status_code=status.HTTP_202_ACCEPTED
)
def request_email_change(
    payload: ChangeEmailRequest, claims: CurrentClaims, service: AccountServiceDep
) -> MessageResponse:
    service.request_email_change(
        claims.user_id,
        claims.session_id,
        password=payload.password.get_secret_value(),
        new_email=str(payload.new_email),
    )
    return MessageResponse(message=EMAIL_CHANGE_SENT)


@router.post("/users/me/email/confirm", response_model=UserRead)
def confirm_email_change(
    payload: ConfirmEmailChangeRequest, claims: CurrentClaims, service: AccountServiceDep
) -> UserRead:
    user = service.confirm_email_change(claims.user_id, claims.session_id, payload.code)
    return UserRead.from_user(user)


@router.delete("/users/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    payload: DeleteAccountRequest, claims: CurrentClaims, service: AccountServiceDep
) -> None:
    service.delete_account(
        claims.user_id, claims.session_id, password=payload.password.get_secret_value()
    )
