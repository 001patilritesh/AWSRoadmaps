"""Composition root for the auth feature: wires concrete implementations to abstractions."""

from datetime import timedelta
from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db_session
from app.core.security.dependencies import get_access_token_service, get_password_hasher
from app.core.security.passwords import PasswordHasher
from app.core.security.tokens import AccessTokenService
from app.modules.account.dependencies import get_account_mailer, get_code_service
from app.modules.account.mailer import AccountMailer
from app.modules.auth.service import AuthPolicy, AuthService
from app.modules.one_time_tokens.service import OneTimeCodeService
from app.modules.sessions.repository import SqlAlchemySessionRepository
from app.modules.users.repository import SqlAlchemyUserRepository


def auth_policy_from(settings: Settings) -> AuthPolicy:
    return AuthPolicy(
        allow_self_registration=settings.allow_self_registration,
        require_email_verification=settings.require_email_verification,
        password_min_length=settings.password_min_length,
        password_max_length=settings.password_max_length,
        refresh_idle_ttl=timedelta(days=settings.refresh_token_idle_ttl_days),
        session_absolute_ttl=timedelta(days=settings.refresh_token_absolute_ttl_days),
        refresh_reuse_grace=timedelta(seconds=settings.refresh_reuse_grace_seconds),
    )


def get_auth_service(
    db: Annotated[Session, Depends(get_db_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    hasher: Annotated[PasswordHasher, Depends(get_password_hasher)],
    access_tokens: Annotated[AccessTokenService, Depends(get_access_token_service)],
    mailer: Annotated[AccountMailer, Depends(get_account_mailer)],
    codes: Annotated[OneTimeCodeService, Depends(get_code_service)],
) -> AuthService:
    return AuthService(
        users=SqlAlchemyUserRepository(db),
        sessions=SqlAlchemySessionRepository(db),
        uow=db,
        hasher=hasher,
        access_tokens=access_tokens,
        policy=auth_policy_from(settings),
        codes=codes,
        mailer=mailer,
    )


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
