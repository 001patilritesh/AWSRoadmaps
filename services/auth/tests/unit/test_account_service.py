import uuid
from dataclasses import replace

import pytest

from app.core.errors import UnauthorizedError
from app.modules.account.errors import EmailInUseError, IncorrectPasswordError, SameEmailError
from app.modules.account.service import AccountService
from app.modules.auth.errors import InvalidCredentialsError, PasswordPolicyError
from app.modules.auth.service import AuthResult, AuthService, ClientInfo
from app.modules.one_time_tokens.service import InvalidOneTimeCodeError
from app.modules.users.models import User
from tests.fakes import (
    FrozenClock,
    InMemorySessionRepository,
    InMemoryUserRepository,
    RecordingEmailGateway,
)

EMAIL = "ada@example.com"
PASSWORD = "correct horse battery"
NEW_PASSWORD = "a brand new passphrase"
CLIENT = ClientInfo(ip_address="203.0.113.7", user_agent="pytest")


def _login(auth: AuthService, password: str = PASSWORD) -> AuthResult:
    return auth.login(email=EMAIL, password=password, client=CLIENT)


def _session_id(auth_service: AuthService, sessions: InMemorySessionRepository) -> uuid.UUID:
    """Sign Ada in and return the new session's id."""
    _login(auth_service)
    return list(sessions.sessions)[-1]


def _wrong(code: str) -> str:
    return f"{(int(code) + 1) % 1_000_000:06d}"


@pytest.fixture
def ada(auth_service: AuthService, users: InMemoryUserRepository) -> User:
    auth_service.register(email=EMAIL, password=PASSWORD, full_name="Ada")
    (user,) = users.by_id.values()
    return user


@pytest.fixture
def unverified(ada: User) -> User:
    ada.email_verified_at = None
    return ada


# ---------------------------------------------------------------- email verification
def test_resend_verification_emails_a_code_to_unverified_users(
    account_service: AccountService, unverified: User, outbox: RecordingEmailGateway
) -> None:
    account_service.resend_verification(EMAIL.upper())

    email = outbox.last_to(EMAIL)
    assert email.template == "verification_code"
    assert email.data["expires_in_minutes"] == 10
    assert email.data["name"] == "Ada"


@pytest.mark.parametrize("email", [EMAIL, "nobody@example.com"])
def test_resend_verification_is_silent_for_verified_or_unknown(
    account_service: AccountService, ada: User, outbox: RecordingEmailGateway, email: str
) -> None:
    account_service.resend_verification(email)

    assert outbox.sent == []


def test_verify_email_with_the_code_marks_user_verified(
    account_service: AccountService, unverified: User, outbox: RecordingEmailGateway
) -> None:
    account_service.resend_verification(EMAIL)
    code = outbox.code_sent_to(EMAIL)

    account_service.verify_email(EMAIL, code)

    assert unverified.email_verified
    with pytest.raises(InvalidOneTimeCodeError):
        account_service.verify_email(EMAIL, code)


def test_verify_email_for_unknown_email_fails_like_a_wrong_code(
    account_service: AccountService,
) -> None:
    with pytest.raises(InvalidOneTimeCodeError):
        account_service.verify_email("nobody@example.com", "123456")


# -------------------------------------------------------------------- password reset
def test_forgot_password_emails_a_reset_code(
    account_service: AccountService, ada: User, outbox: RecordingEmailGateway
) -> None:
    account_service.forgot_password(EMAIL)

    assert outbox.last_to(EMAIL).template == "password_reset_code"


def test_forgot_password_for_unknown_email_sends_nothing(
    account_service: AccountService, outbox: RecordingEmailGateway
) -> None:
    account_service.forgot_password("nobody@example.com")

    assert outbox.sent == []


def test_reset_password_changes_it_and_signs_out_everywhere(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    _login(auth_service)
    account_service.forgot_password(EMAIL)

    account_service.reset_password(EMAIL, outbox.code_sent_to(EMAIL), NEW_PASSWORD)

    assert all(s.revoked_reason == "password_reset" for s in sessions.sessions.values())
    assert outbox.last_to(EMAIL).template == "password_changed"
    with pytest.raises(InvalidCredentialsError):
        _login(auth_service)
    _login(auth_service, NEW_PASSWORD)


def test_reset_password_weak_password_keeps_the_code_usable(
    account_service: AccountService, ada: User, outbox: RecordingEmailGateway
) -> None:
    account_service.forgot_password(EMAIL)
    code = outbox.code_sent_to(EMAIL)

    with pytest.raises(PasswordPolicyError):
        account_service.reset_password(EMAIL, code, "short")
    account_service.reset_password(EMAIL, code, NEW_PASSWORD)


def test_reset_code_works_once_and_verifies_the_email(
    account_service: AccountService, unverified: User, outbox: RecordingEmailGateway
) -> None:
    account_service.forgot_password(EMAIL)
    code = outbox.code_sent_to(EMAIL)
    account_service.reset_password(EMAIL, code, NEW_PASSWORD)

    with pytest.raises(InvalidOneTimeCodeError):
        account_service.reset_password(EMAIL, code, "yet another passphrase")
    assert unverified.email_verified


def test_reset_with_wrong_code_leaves_the_password(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    outbox: RecordingEmailGateway,
) -> None:
    account_service.forgot_password(EMAIL)

    with pytest.raises(InvalidOneTimeCodeError):
        account_service.reset_password(EMAIL, _wrong(outbox.code_sent_to(EMAIL)), NEW_PASSWORD)

    _login(auth_service)


# ------------------------------------------------------------------- change password
def test_change_password_needs_the_current_password(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
) -> None:
    sid = _session_id(auth_service, sessions)

    with pytest.raises(IncorrectPasswordError):
        account_service.change_password(
            ada.id, sid, current_password="wrong one!!", new_password=NEW_PASSWORD
        )


def test_change_password_keeps_this_session_and_ends_the_others(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    _login(auth_service)
    _login(auth_service)
    this, other = sessions.sessions.values()
    account_service.forgot_password(EMAIL)
    pending_reset = outbox.code_sent_to(EMAIL)

    account_service.change_password(
        ada.id, this.id, current_password=PASSWORD, new_password=NEW_PASSWORD
    )

    assert this.revoked_at is None
    assert other.revoked_reason == "password_change"
    with pytest.raises(InvalidOneTimeCodeError):
        account_service.reset_password(EMAIL, pending_reset, "a third passphrase!")


def test_revoked_session_cannot_change_the_password(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    clock: FrozenClock,
) -> None:
    _login(auth_service)
    (session,) = sessions.sessions.values()
    session.revoked_at = clock()

    with pytest.raises(UnauthorizedError):
        account_service.change_password(
            ada.id, session.id, current_password=PASSWORD, new_password=NEW_PASSWORD
        )


# ---------------------------------------------------------------------- change email
def test_email_change_is_confirmed_with_the_code_sent_to_the_new_inbox(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    sid = _session_id(auth_service, sessions)

    account_service.request_email_change(
        ada.id, sid, password=PASSWORD, new_email="Ada.New@Example.com"
    )
    assert ada.email == EMAIL  # nothing changes until confirmed
    code = outbox.code_sent_to("ada.new@example.com")
    user = account_service.confirm_email_change(ada.id, sid, code)

    assert user.email == "ada.new@example.com"
    assert user.email_verified
    notice = outbox.last_to(EMAIL)  # the old address is told
    assert (notice.template, notice.data["new_email"]) == ("email_changed", "ada.new@example.com")


def test_email_change_to_same_address_is_rejected(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
) -> None:
    sid = _session_id(auth_service, sessions)

    with pytest.raises(SameEmailError):
        account_service.request_email_change(ada.id, sid, password=PASSWORD, new_email=EMAIL)


def test_email_change_to_taken_address_is_silent(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    auth_service.register(email="taken@example.com", password=PASSWORD, full_name=None)
    sid = _session_id(auth_service, sessions)
    before = len(outbox.sent)

    account_service.request_email_change(
        ada.id, sid, password=PASSWORD, new_email="taken@example.com"
    )

    assert len(outbox.sent) == before


def test_email_change_fails_if_address_was_taken_meanwhile(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    sid = _session_id(auth_service, sessions)
    account_service.request_email_change(
        ada.id, sid, password=PASSWORD, new_email="new@example.com"
    )
    auth_service.register(email="new@example.com", password=PASSWORD, full_name=None)

    with pytest.raises(EmailInUseError):
        account_service.confirm_email_change(ada.id, sid, outbox.code_sent_to("new@example.com"))


def test_email_change_code_belongs_to_the_requesting_user(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    users: InMemoryUserRepository,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    sid = _session_id(auth_service, sessions)
    account_service.request_email_change(
        ada.id, sid, password=PASSWORD, new_email="new@example.com"
    )
    code = outbox.code_sent_to("new@example.com")
    auth_service.register(email="eve@example.com", password=PASSWORD, full_name=None)
    eve = users.get_by_email("eve@example.com")
    assert eve is not None
    auth_service.login(email="eve@example.com", password=PASSWORD, client=CLIENT)
    eve_sid = list(sessions.sessions)[-1]

    with pytest.raises(InvalidOneTimeCodeError):
        account_service.confirm_email_change(eve.id, eve_sid, code)


# -------------------------------------------------------------------- delete account
def test_delete_account_removes_personal_data_and_frees_the_email(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
    outbox: RecordingEmailGateway,
) -> None:
    sid = _session_id(auth_service, sessions)

    account_service.delete_account(ada.id, sid, password=PASSWORD)

    assert ada.deleted_at is not None
    assert not ada.is_active
    assert ada.full_name is None
    assert ada.email.endswith("@deleted.invalid")
    assert all(s.revoked_reason == "account_deleted" for s in sessions.sessions.values())
    assert outbox.last_to(EMAIL).template == "account_deleted"
    with pytest.raises(InvalidCredentialsError):
        _login(auth_service)
    auth_service.register(email=EMAIL, password=PASSWORD, full_name=None)  # address is free


def test_delete_account_needs_the_password(
    account_service: AccountService,
    auth_service: AuthService,
    ada: User,
    sessions: InMemorySessionRepository,
) -> None:
    sid = _session_id(auth_service, sessions)

    with pytest.raises(IncorrectPasswordError):
        account_service.delete_account(ada.id, sid, password="not the password")

    assert ada.is_active


# ------------------------------------------------------------------- email delivery
def test_email_service_failure_does_not_undo_the_change(
    account_service: AccountService, unverified: User, outbox: RecordingEmailGateway
) -> None:
    outbox.fail = True

    account_service.resend_verification(EMAIL)  # must not raise

    assert outbox.sent == []


def test_registration_with_verification_emails_a_code_and_blocks_login_until_verified(
    auth_service: AuthService,
    account_service: AccountService,
    users: InMemoryUserRepository,
    outbox: RecordingEmailGateway,
) -> None:
    auth_service._policy = replace(auth_service._policy, require_email_verification=True)

    auth_service.register(email=EMAIL, password=PASSWORD, full_name="Ada")
    (user,) = users.by_id.values()

    assert not user.email_verified
    assert outbox.last_to(EMAIL).template == "verification_code"
    account_service.verify_email(EMAIL, outbox.code_sent_to(EMAIL))
    assert _login(auth_service).user is user


def test_registering_a_taken_email_notifies_the_owner_without_a_code(
    auth_service: AuthService, ada: User, outbox: RecordingEmailGateway
) -> None:
    auth_service.register(email=EMAIL, password="some other passphrase", full_name=None)

    notice = outbox.last_to(EMAIL)
    assert notice.template == "existing_account"
    assert "code" not in notice.data  # no secret goes to whoever typed the address
