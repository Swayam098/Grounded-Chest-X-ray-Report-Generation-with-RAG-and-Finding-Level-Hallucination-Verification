"""Report router."""

import io
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_session, require_role
from app.core.errors import NotFoundError
from app.db.models.study import Finding, ReportVersion, Study
from app.db.models.user import User, UserRole
from app.schemas.report import (
    ReportApproveRequest,
    ReportDiffResponse,
    ReportReopenRequest,
    ReportResponse,
    ReportUpdateRequest,
    ReportVersionsResponse,
    ReportVersionSummary,
)
from app.services.report_service import (
    approve_report,
    diff_reports,
    get_latest_report_version,
    get_report_version,
    list_report_versions,
    reopen_report,
    update_report,
)

router = APIRouter(prefix="/studies/{study_id}/report", tags=["report"])


@router.get("", response_model=ReportResponse)
async def get_report(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get current report (latest version)."""
    version = await get_latest_report_version(session, study_id)
    if not version:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Report not found", "details": {}}})

    # Get author name
    author_name = None
    if version.author_id:
        result = await session.execute(select(User).where(User.id == version.author_id))
        author = result.scalar_one_or_none()
        if author:
            author_name = author.full_name

    return ReportResponse(
        study_id=study_id,
        version=version.version,
        status=version.status.value,
        content=version.content,
        author={"type": version.author_type.value, "id": str(version.author_id) if version.author_id else None, "full_name": author_name},
        created_at=version.created_at,
        change_note=version.change_note,
    )


@router.put("", response_model=ReportResponse)
async def update_report_endpoint(
    study_id: UUID,
    body: ReportUpdateRequest,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor)),
):
    """Update report (creates new version)."""
    version = await update_report(
        session=session,
        study_id=study_id,
        user=user,
        base_version=body.base_version,
        content=body.content.model_dump(),
        change_note=body.change_note,
    )

    author_name = user.full_name

    return ReportResponse(
        study_id=study_id,
        version=version.version,
        status=version.status.value,
        content=version.content,
        author={"type": version.author_type.value, "id": str(version.author_id) if version.author_id else None, "full_name": author_name},
        created_at=version.created_at,
        change_note=version.change_note,
    )


@router.post("/approve", response_model=ReportResponse)
async def approve_report_endpoint(
    study_id: UUID,
    body: ReportApproveRequest,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor)),
):
    """Approve a report version."""
    version = await approve_report(
        session=session,
        study_id=study_id,
        user=user,
        version=body.version,
        attestation=body.attestation,
    )

    author_name = user.full_name

    return ReportResponse(
        study_id=study_id,
        version=version.version,
        status=version.status.value,
        content=version.content,
        author={"type": version.author_type.value, "id": str(version.author_id) if version.author_id else None, "full_name": author_name},
        created_at=version.created_at,
        change_note=version.change_note,
    )


@router.post("/reopen", response_model=ReportResponse)
async def reopen_report_endpoint(
    study_id: UUID,
    body: ReportReopenRequest,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor)),
):
    """Reopen an approved report."""
    version = await reopen_report(
        session=session,
        study_id=study_id,
        user=user,
        reason=body.reason,
    )

    author_name = user.full_name

    return ReportResponse(
        study_id=study_id,
        version=version.version,
        status=version.status.value,
        content=version.content,
        author={"type": version.author_type.value, "id": str(version.author_id) if version.author_id else None, "full_name": author_name},
        created_at=version.created_at,
        change_note=version.change_note,
    )


@router.get("/versions", response_model=ReportVersionsResponse)
async def list_versions(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """List report versions."""
    versions = await list_report_versions(session, study_id)

    items = []
    for v in versions:
        author_name = None
        if v.author_id:
            result = await session.execute(select(User).where(User.id == v.author_id))
            author = result.scalar_one_or_none()
            if author:
                author_name = author.full_name

        items.append(
            ReportVersionSummary(
                version=v.version,
                status=v.status.value,
                author_type=v.author_type.value,
                author_id=v.author_id,
                author_name=author_name,
                created_at=v.created_at,
                change_note=v.change_note,
            )
        )

    return ReportVersionsResponse(items=items, total=len(items))


@router.get("/versions/{version}", response_model=ReportResponse)
async def get_version(
    study_id: UUID,
    version: int,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get a specific report version."""
    v = await get_report_version(session, study_id, version)
    if not v:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Version not found", "details": {}}})

    author_name = None
    if v.author_id:
        result = await session.execute(select(User).where(User.id == v.author_id))
        author = result.scalar_one_or_none()
        if author:
            author_name = author.full_name

    return ReportResponse(
        study_id=study_id,
        version=v.version,
        status=v.status.value,
        content=v.content,
        author={"type": v.author_type.value, "id": str(v.author_id) if v.author_id else None, "full_name": author_name},
        created_at=v.created_at,
        change_note=v.change_note,
    )


@router.get("/diff", response_model=ReportDiffResponse)
async def diff_endpoint(
    study_id: UUID,
    from_ver: int = Query(1, alias="from"),
    to_ver: int = Query(2, alias="to"),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Diff two report versions."""
    diff = await diff_reports(session, study_id, from_ver, to_ver)
    return ReportDiffResponse(
        from_version=diff["from_version"],
        to_version=diff["to_version"],
        findings_diff=diff["findings_diff"],
        impression_diff=diff["impression_diff"],
    )


@router.get("/export.pdf")
async def export_pdf(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Export report as PDF."""
    version = await get_latest_report_version(session, study_id)
    if not version:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Report not found", "details": {}}})

    # Audit
    from app.services.audit_service import write_audit
    await write_audit(
        session=session,
        actor=user,
        action="report.export",
        entity_type="report",
        entity_id=version.id,
        summary={"version": version.version, "status": version.status.value},
    )
    await session.commit()

    # Simple PDF generation (placeholder for WeasyPrint)
    content = f"Report v{version.version}\nStatus: {version.status.value}\n\n"
    content += str(version.content)

    return Response(
        content=content.encode(),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=report_{study_id}.pdf"},
    )