import pytest
from pydantic import TypeAdapter

from app.modules.emails.schemas import SendEmailRequest
from app.modules.emails.templates import RenderContext, render

CTX = RenderContext(frontend_url="http://app.test")
REQUEST: TypeAdapter[SendEmailRequest] = TypeAdapter(SendEmailRequest)
CODE_DATA = {"name": "Ada", "code": "042137", "expires_in_minutes": 10}


def _request(template: str, data: dict[str, object]) -> SendEmailRequest:
    return REQUEST.validate_python({"template": template, "to": "ada@example.com", "data": data})


@pytest.mark.parametrize(
    "template", ["verification_code", "password_reset_code", "email_change_code"]
)
def test_code_emails_show_the_code_and_its_expiry(template: str) -> None:
    message = render(_request(template, CODE_DATA), CTX)

    assert message.to == "ada@example.com"
    assert "042137" in message.subject
    assert "042137" in message.text
    assert "042137" in message.html
    assert "expires in 10 minutes" in message.text
    assert message.text.startswith("Hi Ada,")


@pytest.mark.parametrize(
    ("template", "data", "expected"),
    [
        ("existing_account", {"name": None}, "http://app.test/forgot-password"),
        ("password_changed", {}, "password was just changed"),
        ("email_changed", {"new_email": "new@example.com"}, "new@example.com"),
        ("account_deleted", {}, "have been deleted"),
    ],
)
def test_notice_emails_render(template: str, data: dict[str, object], expected: str) -> None:
    message = render(_request(template, data), CTX)

    assert expected in message.text
    assert message.text.startswith("Hi,")


def test_user_data_is_escaped_in_html() -> None:
    message = render(_request("password_changed", {"name": "<script>x</script>"}), CTX)

    assert "<script>" not in message.html
    assert "&lt;script&gt;" in message.html
