
"""Background processing tasks for cxr-verify."""

from celery import Task  # type: ignore[import-not-found]

from app.worker import celery_app


@celery_app.task(name="app.tasks.processing.ping", bind=True)  # type: ignore[attr-defined,no-untyped-call]
def ping(self: Task) -> dict[str, str]:  # type: ignore[return-value]
    """Verify that the Celery worker can execute tasks."""
    return {
        "status": "success",
        "message": "CXR-Verify worker is operational.",
    }
