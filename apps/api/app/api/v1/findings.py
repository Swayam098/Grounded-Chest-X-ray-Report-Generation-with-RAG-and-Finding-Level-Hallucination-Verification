"""Findings router."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_session, require_role
from app.db.models.study import Finding, FindingDecision, ReportVersion, ReportStatus, Study, StudyStatus
from app.db.models.user import User, UserRole
from app.schemas.report import FindingResponse, FindingUpdateRequest

router = APIRouter(prefix="/studies/{study_id}/findings", tags=["findings"])


@router.get("", response_model=list[FindingResponse])
async def list_findings(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """List findings for a study."""
    result = await session.execute(select(Finding).where(Finding.study_id == study_id))
    findings = result.scalars().all()

    return [_finding_to_response(f) for f in findings]


@router.patch("/{finding_id}", response_model=FindingResponse)
async def update_finding(
    study_id: UUID,
    finding_id: UUID,
    body: FindingUpdateRequest,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor)),
):
    """Update finding decision."""
    # Check if report is approved (blocked)
    latest = await session.execute(
        select(ReportVersion)
        .where(ReportVersion.study_id == study_id)
        .order_by(ReportVersion.version.desc())
        .limit(1)
    )
    latest_version = latest.scalar_one_or_none()
    if latest_version and latest_version.status == ReportStatus.approved:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": {"code": "REPORT_LOCKED", "message": "Report is approved and locked", "details": {}}},
        )

    result = await session.execute(
        select(Finding).where(Finding.id == finding_id, Finding.study_id == study_id)
    )
    finding = result.scalar_one_or_none()
    if not finding:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Finding not found", "details": {}}})

    finding.decision = FindingDecision(body.decision)
    finding.override_note = body.override_note
    finding.decided_by_id = user.id
    from datetime import UTC, datetime

    finding.decided_at = datetime.now(UTC)

    # Audit
    from app.services.audit_service import write_audit

    await write_audit(
        session=session,
        actor=user,
        action="finding.decision",
        entity_type="finding",
        entity_id=finding.id,
        summary={"decision": body.decision, "override_note": body.override_note},
    )

    await session.commit()

    # Update study status to in_review if needed
    study_result = await session.execute(select(Study).where(Study.id == study_id))
    study = study_result.scalar_one_or_none()
    if study and study.status == StudyStatus.draft_ready:
        study.status = StudyStatus.in_review
        await session.commit()

    return _finding_to_response(finding)


@router.get("/{finding_id}/heatmap")
async def get_heatmap(
    study_id: UUID,
    finding_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get heatmap PNG for a finding."""
    result = await session.execute(
        select(Finding).where(Finding.id == finding_id, Finding.study_id == study_id)
    )
    finding = result.scalar_one_or_none()
    if not finding:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Finding not found", "details": {}}})

    # Get heatmap from storage
    from app.config import get_settings
    from app.storage.base import LocalStorageBackend

    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    if finding.heatmap_key:
        try:
            data = await storage.get(finding.heatmap_key)
            return Response(content=data, media_type="image/png")
        except FileNotFoundError:
            pass

    # Return empty PNG if no heatmap
    return Response(content=b"", media_type="image/png")


from fastapi.responses import Response

# Also add similar-cases endpoint to findings router for convenience
similar_router = APIRouter(prefix="/studies/{study_id}", tags=["similar-cases"])


@similar_router.get("/similar-cases")
async def get_similar_cases(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get similar cases for a study."""
    from app.db.models.study import SimilarCase

    result = await session.execute(
        select(SimilarCase).where(SimilarCase.study_id == study_id).order_by(SimilarCase.rank)
    )
    cases = result.scalars().all()

    return [
        {
            "rank": c.rank,
            "source_case_id": c.source_case_id,
            "similarity": c.similarity,
            "report_text": c.report_text,
            "thumbnail_url": f"/api/v1/studies/{study_id}/similar-cases/{c.id}/thumbnail",
            "findings_summary": c.findings_summary,
        }
        for c in cases
    ]


def _finding_to_response(f: Finding) -> FindingResponse:
    """Convert Finding model to response."""
    bbox = f.bbox if f.bbox else None
    return FindingResponse(
        id=f.id,
        label=f.label,
        laterality=f.laterality.value,
        sentence_text=f.sentence_text,
        status=f.status.value,
        confidence=f.confidence,
        evidence={
            "classifier_prob": f.classifier_prob,
            "case_agreement": f.case_agreement,
            "localization_score": f.localization_score,
            "heatmap_url": f"/api/v1/studies/{f.study_id}/findings/{f.id}/heatmap",
            "bbox": bbox,
        },
        decision=f.decision.value,
        override_note=f.override_note,
    )