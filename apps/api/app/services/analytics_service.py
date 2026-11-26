"""Analytics service for dashboard and model insights."""

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID

from sqlalchemy import select, func, cast, Date
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.study import Finding, FindingStatus, ReportVersion, ReportStatus, Study, StudyStatus
from app.db.models.user import User


async def get_summary(session: AsyncSession, range_str: str = "30d") -> dict:
    """Get analytics summary."""
    # Parse range
    days = 30
    if range_str == "7d":
        days = 7
    elif range_str == "90d":
        days = 90

    cutoff = datetime.now(UTC) - timedelta(days=days)

    # Total studies
    total_studies = await session.execute(
        select(func.count(Study.id)).where(Study.created_at >= cutoff, Study.deleted_at.is_(None))
    )
    total = total_studies.scalar() or 0

    # Approved studies
    approved = await session.execute(
        select(func.count(Study.id)).where(
            Study.status == StudyStatus.approved,
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    approved_count = approved.scalar() or 0

    # Awaiting review
    awaiting = await session.execute(
        select(func.count(Study.id)).where(
            Study.status.in_([StudyStatus.draft_ready, StudyStatus.in_review]),
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    awaiting_count = awaiting.scalar() or 0

    # Failed studies
    failed = await session.execute(
        select(func.count(Study.id)).where(
            Study.status == StudyStatus.failed,
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    failed_count = failed.scalar() or 0

    # Average turnaround (created -> approved) in minutes
    turnaround_result = await session.execute(
        select(func.avg(
            func.extract("epoch", Study.approved_at) - func.extract("epoch", Study.created_at)
        )).where(
            Study.status == StudyStatus.approved,
            Study.approved_at.is_not(None),
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    avg_turnaround_seconds = turnaround_result.scalar()
    avg_turnaround_minutes = round(avg_turnaround_seconds / 60, 1) if avg_turnaround_seconds else 0

    # Average processing ms
    proc_result = await session.execute(
        select(func.avg(Study.processing_ms)).where(
            Study.processing_ms.is_not(None),
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    avg_processing_ms = round(proc_result.scalar() or 0)

    # Finding status distribution
    finding_dist = {"supported": 0, "uncertain": 0, "removed": 0}
    finding_result = await session.execute(
        select(Finding.status, func.count(Finding.id))
        .join(Study, Finding.study_id == Study.id)
        .where(Study.created_at >= cutoff, Study.deleted_at.is_(None))
        .group_by(Finding.status)
    )
    for status_val, count in finding_result.all():
        finding_dist[status_val.value if hasattr(status_val, "value") else str(status_val)] = count

    # Override rate
    total_decisions = await session.execute(
        select(func.count(Finding.id))
        .join(Study, Finding.study_id == Study.id)
        .where(
            Finding.decision.is_not(None),
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    total_dec = total_decisions.scalar() or 0

    # Decisions that differ from model verdict
    overrides = 0
    # A finding is "overridden" if decision != pending and differs from model status
    # Model removed but clinician accepted = override, etc.
    # For simplicity, count non-pending decisions as overrides for now
    # (more precise logic can be added later)
    override_result = await session.execute(
        select(func.count(Finding.id))
        .join(Study, Finding.study_id == Study.id)
        .where(
            Finding.decision.in_(["accepted", "rejected"]),
            Study.created_at >= cutoff,
            Study.deleted_at.is_(None),
        )
    )
    override_count = override_result.scalar() or 0
    override_rate = round(override_count / total_dec, 3) if total_dec > 0 else 0.0

    # Studies per day
    studies_per_day_result = await session.execute(
        select(
            cast(Study.created_at, Date).label("date"),
            func.count(Study.id).label("count"),
        )
        .where(Study.created_at >= cutoff, Study.deleted_at.is_(None))
        .group_by(cast(Study.created_at, Date))
        .order_by(cast(Study.created_at, Date))
    )
    studies_per_day = [
        {"date": str(row.date), "count": row.count}
        for row in studies_per_day_result.all()
    ]

    # Top findings
    top_findings_result = await session.execute(
        select(Finding.label, func.count(Finding.id).label("count"))
        .join(Study, Finding.study_id == Study.id)
        .where(Study.created_at >= cutoff, Study.deleted_at.is_(None))
        .group_by(Finding.label)
        .order_by(func.count(Finding.id).desc())
        .limit(10)
    )
    top_findings = [
        {"label": row.label, "count": row.count}
        for row in top_findings_result.all()
    ]

    return {
        "totals": {
            "studies": total,
            "approved": approved_count,
            "awaiting_review": awaiting_count,
            "failed": failed_count,
        },
        "avg_turnaround_minutes": avg_turnaround_minutes,
        "avg_processing_ms": avg_processing_ms,
        "finding_status_distribution": finding_dist,
        "override_rate": override_rate,
        "studies_per_day": studies_per_day,
        "top_findings": top_findings,
    }


def get_model_insights() -> dict:
    """Load model insights from ml/results/ablation.json."""
    # Try multiple paths
    paths = [
        Path("ml/results/ablation.json"),
        Path("../ml/results/ablation.json"),
        Path("../../ml/results/ablation.json"),
    ]
    for p in paths:
        if p.exists():
            try:
                return json.loads(p.read_text())
            except (json.JSONDecodeError, IOError):
                pass

    # Return placeholder if file not found
    return {
        "placeholder": True,
        "message": "Model insights not yet available. Run ML training to generate ablation.json.",
        "ablation": [],
        "metrics": {},
    }