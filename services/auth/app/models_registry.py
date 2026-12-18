"""Imports every ORM model so `Base.metadata` is complete (used by Alembic).

Add one import per feature module.
"""

from app.core.database import Base
from app.modules.one_time_tokens import models as one_time_tokens_models
from app.modules.sessions import models as sessions_models
from app.modules.users import models as users_models

__all__ = [
    "Base",
    "one_time_tokens_models",
    "sessions_models",
    "users_models",
]
