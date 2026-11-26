"""Error handling utilities."""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from pydantic import ValidationError as PydanticValidationError
from sqlalchemy.exc import IntegrityError


class AppError(Exception):
    """Base application error."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: dict[str, object] | None = None,
    ) -> None:
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or {}
        super().__init__(message)


class UnauthenticatedError(AppError):
    """Authentication required."""

    def __init__(
        self,
        message: str = "Authentication required",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "UNAUTHENTICATED", message, status.HTTP_401_UNAUTHORIZED, details
        )


class ForbiddenError(AppError):
    """Permission denied."""

    def __init__(
        self,
        message: str = "Permission denied",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "FORBIDDEN", message, status.HTTP_403_FORBIDDEN, details
        )


class NotFoundError(AppError):
    """Resource not found."""

    def __init__(
        self,
        message: str = "Resource not found",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "NOT_FOUND", message, status.HTTP_404_NOT_FOUND, details
        )


class AppValidationError(AppError):
    """Validation error."""

    def __init__(
        self,
        message: str = "Validation error",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "VALIDATION_ERROR",
            message,
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            details,
        )


class VersionConflictError(AppError):
    """Version conflict (optimistic locking)."""

    def __init__(
        self,
        message: str = "Version conflict",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "VERSION_CONFLICT", message, status.HTTP_409_CONFLICT, details
        )


class ReportLockedError(AppError):
    """Report is locked (approved)."""

    def __init__(
        self,
        message: str = "Report is locked",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "REPORT_LOCKED", message, status.HTTP_409_CONFLICT, details
        )


class AttestationRequiredError(AppError):
    """Attestation required for approval."""

    def __init__(
        self,
        message: str = "Attestation required",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "ATTESTATION_REQUIRED", message, status.HTTP_400_BAD_REQUEST, details
        )


class FileTooLargeError(AppError):
    """File size exceeds limit."""

    def __init__(
        self,
        message: str = "File too large",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "FILE_TOO_LARGE",
            message,
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            details,
        )


class UnsupportedFileError(AppError):
    """Unsupported file type."""

    def __init__(
        self,
        message: str = "Unsupported file type",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "UNSUPPORTED_FILE",
            message,
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            details,
        )


class RateLimitedError(AppError):
    """Rate limit exceeded."""

    def __init__(
        self,
        message: str = "Rate limit exceeded",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "RATE_LIMITED",
            message,
            status.HTTP_429_TOO_MANY_REQUESTS,
            details,
        )


class InternalError(AppError):
    """Internal server error."""

    def __init__(
        self,
        message: str = "Internal server error",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(
            "INTERNAL_ERROR",
            message,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            details,
        )


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    """Handle application errors."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message, "details": exc.details}},
    )


async def validation_exception_handler(
    request: Request, exc: PydanticValidationError
) -> JSONResponse:
    """Handle Pydantic validation errors."""
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Validation error",
                "details": exc.errors(),
            }
        },
    )


async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    """Handle SQLAlchemy integrity errors."""
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "error": {
                "code": "CONFLICT",
                "message": "Resource conflict",
                "details": {},
            }
        },
    )


async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Handle unexpected errors."""
    request_id = getattr(request.state, "request_id", "unknown")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred",
                "details": {"request_id": request_id},
            }
        },
    )


def register_error_handlers(app: FastAPI) -> None:
    """Register all error handlers."""
    app.add_exception_handler(AppError, app_error_handler)  # type: ignore[arg-type]
    app.add_exception_handler(AppValidationError, validation_exception_handler)  # type: ignore[arg-type]
    app.add_exception_handler(IntegrityError, integrity_error_handler)  # type: ignore[arg-type]
    app.add_exception_handler(Exception, generic_exception_handler)
