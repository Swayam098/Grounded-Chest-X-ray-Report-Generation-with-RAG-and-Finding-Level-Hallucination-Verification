"""Pytest configuration for cxr-verify API tests."""

import os
import sys
from pathlib import Path

import pytest
from sqlalchemy import select

# Add the app directory to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import create_access_token
from app.db.models.user import User, UserRole
from app.db.session import async_session_maker

# Set test environment
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://cxr:cxr@localhost:5432/cxr_verify")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/0")
os.environ.setdefault("JWT_SECRET", "test-secret-key-for-testing-only")
os.environ.setdefault("DEBUG", "true")


# Pre-fetch user IDs at module load time (once per test session)
# These are the known seeded user emails and their roles
_ADMIN_EMAIL = "admin@cxr-verify.local"
_DOCTOR_EMAIL = "dr.smith@cxr-verify.local"


def _get_seeded_user_ids():
    """Get user IDs from seeded database - runs once at import."""
    import asyncio

    async def _fetch():
        async with async_session_maker() as session:
            admin_result = await session.execute(select(User.id).where(User.email == _ADMIN_EMAIL))
            doctor_result = await session.execute(select(User.id).where(User.email == _DOCTOR_EMAIL))
            return admin_result.scalar_one_or_none(), doctor_result.scalar_one_or_none()

    try:
        return asyncio.run(_fetch())
    except RuntimeError:
        # Event loop already running - will fetch lazily
        return None, None


_ADMIN_ID, _DOCTOR_ID = _get_seeded_user_ids()


@pytest.fixture(scope="session")
def admin_user_id() -> str:
    """Admin user ID from seeded data."""
    assert _ADMIN_ID is not None, "Admin user not seeded - run 'make seed' first"
    return str(_ADMIN_ID)


@pytest.fixture(scope="session")
def doctor_user_id() -> str:
    """Doctor user ID from seeded data."""
    assert _DOCTOR_ID is not None, "Doctor user not seeded - run 'make seed' first"
    return str(_DOCTOR_ID)


@pytest.fixture(scope="session")
def app():
    """Create test FastAPI app without lifespan to avoid engine disposal during tests."""
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse

    from app.config import get_settings
    from app.main import FastAPI

    settings = get_settings()

    app = FastAPI(
        title="cxr-verify API",
        version="0.1.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        lifespan=None,  # Disable lifespan for testing
    )

    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers
    from app.api.v1 import admin, analytics, audit, auth, findings, reports, studies
    app.include_router(auth.router, prefix="/api/v1")
    app.include_router(admin.router, prefix="/api/v1")
    app.include_router(audit.router, prefix="/api/v1")
    app.include_router(studies.router, prefix="/api/v1")
    app.include_router(reports.router, prefix="/api/v1")
    app.include_router(findings.router, prefix="/api/v1")
    app.include_router(findings.similar_router, prefix="/api/v1")
    app.include_router(analytics.router, prefix="/api/v1")

    @app.get("/health", tags=["health"])
    async def health_check() -> dict[str, str]:
        """Liveness probe endpoint."""
        return {"status": "ok"}

    @app.get("/ready", tags=["health"])
    async def readiness_check() -> dict[str, str]:
        """Readiness probe endpoint."""
        return {"status": "ok"}

    @app.get("/openapi.json", tags=["meta"], include_in_schema=False)
    async def openapi_json() -> JSONResponse:
        """Export OpenAPI schema for type generation."""
        return JSONResponse(app.openapi())

    # Register error handlers
    from app.core.errors import register_error_handlers
    register_error_handlers(app)

    return app


@pytest.fixture(scope="session")
def client(app):
    """Create test client."""
    from fastapi.testclient import TestClient
    with TestClient(app, raise_server_exceptions=True) as test_client:
        yield test_client


@pytest.fixture(scope="function")
def admin_token(admin_user_id: str) -> str:
    """Create access token for test admin user."""
    # Create a minimal user object for token generation
    user = User(id=_ADMIN_ID, email=_ADMIN_EMAIL, role=UserRole.admin)
    token, _ = create_access_token(user)
    return token


@pytest.fixture(scope="function")
def doctor_token(doctor_user_id: str) -> str:
    """Create access token for test doctor user."""
    user = User(id=_DOCTOR_ID, email=_DOCTOR_EMAIL, role=UserRole.doctor)
    token, _ = create_access_token(user)
    return token


