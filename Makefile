.PHONY: dev test seed lint typecheck api-lint api-typecheck api-test web-lint web-typecheck web-test web-gen-api alembic-upgrade alembic-revision help

# Default target
help:
	@echo "Available commands:"
	@echo "  make dev              - Start all services with docker compose (db, redis, api, worker, web)"
	@echo "  make test             - Run all unit tests (api + web)"
	@echo "  make seed             - Seed demo users and sample studies (mock provider)"
	@echo "  make lint             - Run linting for both api and web"
	@echo "  make typecheck        - Run type checking for both api and web"
	@echo "  make api-lint         - Run ruff linting on api"
	@echo "  make api-typecheck    - Run mypy type checking on api"
	@echo "  make api-test         - Run pytest on api"
	@echo "  make web-lint         - Run eslint on web"
	@echo "  make web-typecheck    - Run tsc type checking on web"
	@echo "  make web-test         - Run vitest on web"
	@echo "  make web-gen-api      - Regenerate TS types from API OpenAPI schema"
	@echo "  make alembic-upgrade  - Run alembic migrations to head"
	@echo "  make alembic-revision - Create new alembic revision (usage: make alembic-revision msg='message')"

# Docker compose - start all services
dev:
	docker compose -f infra/docker-compose.yml up --build

# Run all tests
test: api-test web-test

# Seed database with demo data
seed:
	docker compose -f infra/docker-compose.yml exec -T api uv run python scripts/seed.py

# Linting
lint: api-lint web-lint

api-lint:
	cd apps/api && uv run ruff check .

web-lint:
	cd apps/web && pnpm lint

# Type checking
typecheck: api-typecheck web-typecheck

api-typecheck:
	cd apps/api && uv run mypy app

web-typecheck:
	cd apps/web && pnpm typecheck

# Tests
api-test:
	cd apps/api && uv run pytest -q

web-test:
	cd apps/web && pnpm test

web-gen-api:
	cd apps/web && pnpm gen:api

# Database migrations
alembic-upgrade:
	cd apps/api && uv run alembic upgrade head

alembic-revision:
	cd apps/api && uv run alembic revision --autogenerate -m "$(msg)"