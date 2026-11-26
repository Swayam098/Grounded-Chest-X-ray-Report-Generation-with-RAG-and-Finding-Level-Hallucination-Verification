"""Audit schemas."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AuditEventResponse(BaseModel):
    """Audit event response."""

    id: int
    occurred_at: datetime
    actor_id: UUID | None = None
    actor_role: str | None = None
    action: str
    entity_type: str | None = None
    entity_id: UUID | None = None
    summary: dict[str, Any] | None = None
    ip: str | None = None
    user_agent: str | None = None
