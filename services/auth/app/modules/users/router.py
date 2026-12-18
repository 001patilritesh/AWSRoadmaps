"""HTTP endpoints for the signed-in user's own profile."""

from fastapi import APIRouter

from app.core.security.dependencies import CurrentClaims
from app.modules.users.dependencies import UserServiceDep
from app.modules.users.schemas import UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserRead)
def get_me(claims: CurrentClaims, service: UserServiceDep) -> UserRead:
    return UserRead.from_user(service.get_active_user(claims.user_id))


@router.patch("/me", response_model=UserRead)
def update_me(payload: UserUpdate, claims: CurrentClaims, service: UserServiceDep) -> UserRead:
    return UserRead.from_user(service.update_profile(claims.user_id, payload))
