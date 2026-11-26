
# Multi-stage Dockerfile for FastAPI API and Celery Worker

# ==========================================
# Stage 1: Build dependencies
# ==========================================
FROM python:3.12-slim AS builder

# Install uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

WORKDIR /app

# Copy dependency configuration
COPY apps/api/pyproject.toml ./pyproject.toml

# Install runtime dependencies without requiring uv.lock
RUN uv sync --no-install-project


# ==========================================
# Stage 2: Runtime
# ==========================================
FROM python:3.12-slim AS runtime

# Install curl for health checks
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user
RUN groupadd -r appuser \
    && useradd -r -g appuser appuser

WORKDIR /app

# Copy virtual environment
COPY --from=builder /app/.venv /app/.venv

# Copy API application
COPY apps/api/app/ ./app/

# Create uploads directory and set permissions
RUN mkdir -p /app/uploads \
    && chown -R appuser:appuser /app

# Environment variables
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Expose API port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=3 \
    CMD curl -fsS http://localhost:8000/ready || exit 1

# Run as non-root user
USER appuser

# Default API command (overridden for Celery worker)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
