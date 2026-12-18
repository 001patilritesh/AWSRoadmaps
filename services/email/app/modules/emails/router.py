"""HTTP endpoint for sending email. Internal only: requires the service API key."""

from fastapi import APIRouter, BackgroundTasks, status

from app.core.security import InternalCaller
from app.modules.emails.dependencies import EmailServiceDep
from app.modules.emails.schemas import AcceptedResponse, SendEmailRequest

router = APIRouter(prefix="/emails", tags=["emails"])


@router.post("", response_model=AcceptedResponse, status_code=status.HTTP_202_ACCEPTED)
def send_email(
    payload: SendEmailRequest,
    _: InternalCaller,
    service: EmailServiceDep,
    background: BackgroundTasks,
) -> AcceptedResponse:
    background.add_task(service.deliver, payload)
    return AcceptedResponse()
