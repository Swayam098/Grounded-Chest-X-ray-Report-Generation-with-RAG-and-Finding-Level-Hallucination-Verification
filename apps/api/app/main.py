"""FastAPI application factory for cxr-verify API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Application lifespan handler."""
    # Startup
    yield
    # Shutdown - dispose of database engine
    await engine.dispose()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title="cxr-verify API",
        version="0.1.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        lifespan=lifespan,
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


app = create_app()
