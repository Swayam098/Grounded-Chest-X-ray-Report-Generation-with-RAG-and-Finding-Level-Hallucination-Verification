"""Audit service."""

from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.audit import AuditEvent
from app.db.models.user import User


async def write_audit(
    session: AsyncSession,
    actor: User | None,
    action: str,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
    summary: dict[str, Any] | None = None,
    ip: str | None = None,
    user_agent: str | None = None,
) -> AuditEvent:
    """Write an audit event."""
    audit = AuditEvent(
        actor_id=actor.id if actor else None,
        actor_role=actor.role.value if actor else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        summary=summary,
        ip=ip,
        user_agent=user_agent,
    )
    session.add(audit)
    await session.flush()
    return audit


async def get_audit_events(
    session: AsyncSession,
    actor_id: UUID | None = None,
    action: str | None = None,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    page: int = 1,
    page_size: int = 25,
) -> tuple[list[AuditEvent], int]:
    """Get audit events with filters."""
    query = select(AuditEvent)

    if actor_id:
        query = query.where(AuditEvent.actor_id == actor_id)
    if action:
        query = query.where(AuditEvent.action == action)
    if entity_type:
        query = query.where(AuditEvent.entity_type == entity_type)
    if entity_id:
        query = query.where(AuditEvent.entity_id == entity_id)
    if date_from:
        query = query.where(AuditEvent.occurred_at >= date_from)
    if date_to:
        query = query.where(AuditEvent.occurred_at <= date_to)

    # Count total
    count_query = select(AuditEvent).from_statement(query.with_only_columns(AuditEvent.id))
    total_result = await session.execute(count_query)
    total = len(total_result.scalars().all())

    # Get paginated results
    query = query.order_by(desc(AuditEvent.occurred_at))
    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await session.execute(query)
    events = result.scalars().all()

    return list(events), total
