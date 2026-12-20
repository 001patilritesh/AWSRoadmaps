"""Imports every ORM model so `Base.metadata` is complete (used by Alembic).

Add one import per feature module.
"""

from app.core.database import Base
from app.modules.lab_notes import models as lab_notes_models
from app.modules.progress import models as progress_models

__all__ = ["Base", "lab_notes_models", "progress_models"]
