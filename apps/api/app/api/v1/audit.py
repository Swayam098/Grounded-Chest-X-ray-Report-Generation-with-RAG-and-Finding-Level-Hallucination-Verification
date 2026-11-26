"""Audit router."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_session, require_role
from app.db.models.user import UserRole
from app.schemas.audit import AuditEventResponse
from app.services.audit_service import get_audit_events

router = APIRouter(prefix="/audit", tags=["audit"])

audit_role_dep = [Depends(require_role(UserRole.admin))]


@router.get("/events", response_model=list[AuditEventResponse], dependencies=audit_role_dep)
async def list_audit_events(  # noqa: B008
    session: AsyncSession = Depends(get_session),  # noqa: B008
    actor_id: UUID | None = Query(None),  # noqa: B008
    action: str | None = Query(None),  # noqa: B008
    entity_type: str | None = Query(None),  # noqa: B008
    entity_id: UUID | None = Query(None),  # noqa: B008
    date_from: datetime | None = Query(None),  # noqa: B008
    date_to: datetime | None = Query(None),  # noqa: B008
    page: int = Query(1, ge=1),  # noqa: B008
    page_size: int = Query(25, ge=1, le=100),  # noqa: B008
) -> list[AuditEventResponse]:
    """List audit events."""
    events, total = await get_audit_events(
        session=session,
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )

    return [
        AuditEventResponse(
            id=event.id,
            occurred_at=event.occurred_at,
            actor_id=event.actor_id,
            actor_role=event.actor_role,
            action=event.action,
            entity_type=event.entity_type,
            entity_id=event.entity_id,
            summary=event.summary,
            ip=event.ip,
            user_agent=event.user_agent,
        )
        for event in events
    ]


@router.get("/events/export.csv", dependencies=audit_role_dep)
async def export_audit_events(  # noqa: B008
    session: AsyncSession = Depends(get_session),  # noqa: B008
    actor_id: UUID | None = Query(None),  # noqa: B008
    action: str | None = Query(None),  # noqa: B008
    entity_type: str | None = Query(None),  # noqa: B008
    entity_id: UUID | None = Query(None),  # noqa: B008
    date_from: datetime | None = Query(None),  # noqa: B008
    date_to: datetime | None = Query(None),  # noqa: B008
) -> StreamingResponse:
    """Export audit events as CSV."""
    import csv
    import io

    events, _ = await get_audit_events(
        session=session,
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        date_from=date_from,
        date_to=date_to,
        page=1,
        page_size=10000,  # Large limit for export
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "occurred_at",
            "actor_id",
            "actor_role",
            "action",
            "entity_type",
            "entity_id",
            "summary",
            "ip",
            "user_agent",
        ]
    )

    for event in events:
        writer.writerow([
            event.id,
            event.occurred_at.isoformat(),
            str(event.actor_id) if event.actor_id else "",
            event.actor_role or "",
            event.action,
            event.entity_type or "",
            str(event.entity_id) if event.entity_id else "",
            str(event.summary) if event.summary else "",
            event.ip or "",
            event.user_agent or "",
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=audit_events.csv"},
    )
