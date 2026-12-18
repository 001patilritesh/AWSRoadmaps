"""Process-wide logging setup. Plain text for now; JSON output and a redaction filter for
secrets arrive with the Phase 3 hardening (docs/plans/auth-service.md)."""

import logging

LOG_FORMAT = "%(asctime)s %(levelname)s %(name)s: %(message)s"


def configure_logging(level: int = logging.INFO) -> None:
    """Send `app.*` log records to stderr. Idempotent: keeps handlers a host already set up."""
    app_logger = logging.getLogger("app")
    app_logger.setLevel(level)
    if not app_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(LOG_FORMAT))
        app_logger.addHandler(handler)
