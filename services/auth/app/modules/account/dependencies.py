"""Composition root for the account feature (and the email/code pieces auth registration reuses)."""

from datetime import timedelta
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.adapters.email_service import EmailGateway, HttpEmailGateway
from app.core.config import Settings, get_settings
from app.core.database import get_db_session
from app.core.security.dependencies import get_password_hasher
from app.core.security.passwords import PasswordHasher
from app.modules.account.mailer import AccountMailer
from app.modules.account.service import AccountPolicy, AccountService
from app.modules.one_time_tokens.repository import SqlAlchemyOneTimeTokenRepository
from app.modules.one_time_tokens.service import CodePolicy, OneTimeCodeService
from app.modules.sessions.repository import SqlAlchemySessionRepository
from app.modules.users.repository import SqlAlchemyUserRepository


@lru_cache
def get_email_gateway() -> EmailGateway:
    settings = get_settings()
    return HttpEmailGateway(
        settings.email_service_url,
        settings.email_service_api_key.get_secret_value(),
        timeout_seconds=settings.email_service_timeout_seconds,
    )


def get_account_mailer(
    settings: Annotated[Settings, Depends(get_settings)],
    gateway: Annotated[EmailGateway, Depends(get_email_gateway)],
) -> AccountMailer:
    return AccountMailer(gateway, code_ttl_minutes=settings.otp_ttl_minutes)


def code_policy_from(settings: Settings) -> CodePolicy:
    return CodePolicy(
        secret=settings.otp_secret.get_secret_value().encode(),
        ttl=timedelta(minutes=settings.otp_ttl_minutes),
        max_attempts=settings.otp_max_attempts,
    )


def get_code_service(
    db: Annotated[Session, Depends(get_db_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> OneTimeCodeService:
    return OneTimeCodeService(
        SqlAlchemyOneTimeTokenRepository(db), uow=db, policy=code_policy_from(settings)
    )


def get_account_service(
    db: Annotated[Session, Depends(get_db_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    hasher: Annotated[PasswordHasher, Depends(get_password_hasher)],
    mailer: Annotated[AccountMailer, Depends(get_account_mailer)],
    codes: Annotated[OneTimeCodeService, Depends(get_code_service)],
) -> AccountService:
    return AccountService(
        users=SqlAlchemyUserRepository(db),
        sessions=SqlAlchemySessionRepository(db),
        codes=codes,
        uow=db,
        hasher=hasher,
        mailer=mailer,
        policy=AccountPolicy(
            password_min_length=settings.password_min_length,
            password_max_length=settings.password_max_length,
        ),
    )


AccountServiceDep = Annotated[AccountService, Depends(get_account_service)]
