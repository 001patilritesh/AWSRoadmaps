"""Email templates: request in, `EmailMessage` (plain text + HTML) out. Pure functions.

`render` matches on the request type; mypy's exhaustiveness check (`assert_never`) makes
adding a template to `SendEmailRequest` without a renderer a type error.
"""

from dataclasses import dataclass
from html import escape
from typing import assert_never

from app.adapters.sender import EmailMessage
from app.modules.emails.schemas import (
    AccountDeletedEmail,
    CodeData,
    EmailChangeCodeEmail,
    EmailChangedEmail,
    ExistingAccountEmail,
    PasswordChangedEmail,
    PasswordResetCodeEmail,
    SendEmailRequest,
    VerificationCodeEmail,
)

APP_NAME = "AWS Roadmaps"


@dataclass(frozen=True)
class RenderContext:
    frontend_url: str


def render(request: SendEmailRequest, ctx: RenderContext) -> EmailMessage:  # noqa: PLR0911 (one return per template)
    match request:
        case VerificationCodeEmail(to=to, data=data):
            return _code_email(
                to, f"{data.code} is your {APP_NAME} verification code", data,
                "Use this code to verify your email address:",
                "If you didn't create an account, you can ignore this email.",
            )  # fmt: skip
        case PasswordResetCodeEmail(to=to, data=data):
            return _code_email(
                to, f"{data.code} is your {APP_NAME} password reset code", data,
                "Use this code to choose a new password:",
                "If you didn't ask to reset your password, ignore this email; "
                "your password stays the same.",
            )  # fmt: skip
        case EmailChangeCodeEmail(to=to, data=data):
            return _code_email(
                to, f"{data.code} confirms your new {APP_NAME} email", data,
                "Enter this code in your account settings to make this your sign-in email:",
                "If you didn't ask for this, ignore this email.",
            )  # fmt: skip
        case ExistingAccountEmail(to=to, data=data):
            forgot = f"{ctx.frontend_url.rstrip('/')}/forgot-password"
            return _email(
                to, f"Someone tried to sign up with your email on {APP_NAME}", data.name,
                [
                    "Someone (hopefully you) tried to create an account with this email, but "
                    "you already have one. If you forgot your password, reset it here:",
                    forgot,
                    "If this wasn't you, you can ignore this email; your account is unchanged.",
                ],
            )  # fmt: skip
        case PasswordChangedEmail(to=to, data=data):
            return _email(
                to, f"Your {APP_NAME} password was changed", data.name,
                [
                    "Your password was just changed and your other sessions were signed out.",
                    "If this wasn't you, reset your password immediately using "
                    "'Forgot password'.",
                ],
            )  # fmt: skip
        case EmailChangedEmail(to=to, data=data):
            return _email(
                to, f"Your {APP_NAME} email was changed", data.name,
                [
                    f"Your sign-in email was changed to {data.new_email}. This address no "
                    "longer works for signing in.",
                    "If this wasn't you, contact support immediately.",
                ],
            )  # fmt: skip
        case AccountDeletedEmail(to=to, data=data):
            return _email(
                to, f"Your {APP_NAME} account was deleted", data.name,
                ["Your account and its personal data have been deleted. Sorry to see you go."],
            )  # fmt: skip
        case _:
            assert_never(request)


def _code_email(to: str, subject: str, data: CodeData, intro: str, outro: str) -> EmailMessage:
    expiry = f"The code expires in {data.expires_in_minutes} minutes. Never share it."
    text = "\n\n".join([_greeting(data.name), intro, data.code, expiry, outro, _signature()])
    html = "\n".join(
        [
            f"<p>{escape(_greeting(data.name))}</p>",
            f"<p>{escape(intro)}</p>",
            '<p style="font-size:28px;font-weight:600;letter-spacing:6px;'
            f'font-family:monospace">{escape(data.code)}</p>',
            f"<p>{escape(expiry)}</p>",
            f"<p>{escape(outro)}</p>",
            f"<p>{escape(_signature())}</p>",
        ]
    )
    return EmailMessage(to=to, subject=subject, text=text, html=html)


def _email(to: str, subject: str, name: str | None, paragraphs: list[str]) -> EmailMessage:
    parts = [_greeting(name), *paragraphs, _signature()]
    text = "\n\n".join(parts)
    html = "\n".join(f"<p>{escape(p)}</p>" for p in parts)
    return EmailMessage(to=to, subject=subject, text=text, html=html)


def _greeting(name: str | None) -> str:
    return f"Hi {name}," if name else "Hi,"


def _signature() -> str:
    return f"— The {APP_NAME} team"
