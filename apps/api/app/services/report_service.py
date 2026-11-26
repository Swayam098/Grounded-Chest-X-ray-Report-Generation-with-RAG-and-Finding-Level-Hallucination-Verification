"""Report service for versioning and management."""

import difflib
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import (
    AttestationRequiredError,
    ReportLockedError,
    VersionConflictError,
)
from app.db.models.study import Finding, ReportVersion, ReportStatus, AuthorType, Study, StudyStatus
from app.db.models.user import User
from app.services.audit_service import write_audit


async def get_latest_report_version(session: AsyncSession, study_id: UUID) -> ReportVersion | None:
    """Get the latest report version for a study."""
    result = await session.execute(
        select(ReportVersion)
        .where(ReportVersion.study_id == study_id)
        .order_by(ReportVersion.version.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def get_report_version(session: AsyncSession, study_id: UUID, version: int) -> ReportVersion | None:
    """Get a specific report version."""
    result = await session.execute(
        select(ReportVersion).where(
            ReportVersion.study_id == study_id,
            ReportVersion.version == version,
        )
    )
    return result.scalar_one_or_none()


async def list_report_versions(session: AsyncSession, study_id: UUID) -> list[ReportVersion]:
    """List all report versions for a study."""
    result = await session.execute(
        select(ReportVersion)
        .where(ReportVersion.study_id == study_id)
        .order_by(ReportVersion.version.asc())
    )
    return list(result.scalars().all())


async def get_report(
    session: AsyncSession, study_id: UUID
) -> ReportVersion | None:
    """Get current report (latest version)."""
    return await get_latest_report_version(session, study_id)


async def update_report(
    session: AsyncSession,
    study_id: UUID,
    user: User,
    base_version: int,
    content: dict[str, object],
    change_note: str | None = None,
) -> ReportVersion:
    """Update report (creates new version)."""
    latest = await get_latest_report_version(session, study_id)
    if not latest:
        raise ValueError("No report version exists")

    # Check version conflict
    if base_version != latest.version:
        raise VersionConflictError(
            message=f"Base version {base_version} does not match latest {latest.version}",
            details={"base_version": base_version, "latest_version": latest.version},
        )

    # Check if locked (approved)
    if latest.status == ReportStatus.approved:
        raise ReportLockedError(message="Report is approved and locked")

    # Create new version
    new_version = ReportVersion(
        study_id=study_id,
        version=latest.version + 1,
        status=ReportStatus.edited,
        content=content,
        author_type=AuthorType.user,
        author_id=user.id,
        change_note=change_note,
    )
    session.add(new_version)

    # Update study status to in_review if needed
    study_result = await session.execute(select(Study).where(Study.id == study_id))
    study = study_result.scalar_one_or_none()
    if study and study.status == StudyStatus.draft_ready:
        study.status = StudyStatus.in_review

    # Audit
    await write_audit(
        session=session,
        actor=user,
        action="report.edit",
        entity_type="report",
        entity_id=new_version.id,
        summary={"version": new_version.version, "change_note": change_note},
    )

    await session.commit()
    return new_version


async def approve_report(
    session: AsyncSession,
    study_id: UUID,
    user: User,
    version: int,
    attestation: bool,
) -> ReportVersion:
    """Approve a report version."""
    if not attestation:
        raise AttestationRequiredError(message="Attestation is required to approve")

    latest = await get_latest_report_version(session, study_id)
    if not latest or latest.version != version:
        raise VersionConflictError(
            message=f"Version {version} is not the latest",
            details={"version": version, "latest_version": latest.version if latest else None},
        )

    # Set version approved
    latest.status = ReportStatus.approved

    # Update study
    study_result = await session.execute(select(Study).where(Study.id == study_id))
    study = study_result.scalar_one_or_none()
    if study:
        study.status = StudyStatus.approved
        study.approved_by_id = user.id
        study.approved_at = datetime.now(UTC)

    # Audit
    await write_audit(
        session=session,
        actor=user,
        action="report.approve",
        entity_type="report",
        entity_id=latest.id,
        summary={"version": latest.version, "attestation": attestation},
    )

    await session.commit()
    return latest


async def reopen_report(
    session: AsyncSession,
    study_id: UUID,
    user: User,
    reason: str,
) -> ReportVersion:
    """Reopen an approved report (creates new draft version)."""
    latest = await get_latest_report_version(session, study_id)
    if not latest or latest.status != ReportStatus.approved:
        raise ValueError("No approved report to reopen")

    # Create new draft version from approved content
    new_version = ReportVersion(
        study_id=study_id,
        version=latest.version + 1,
        status=ReportStatus.draft,
        content=latest.content,
        author_type=AuthorType.user,
        author_id=user.id,
        change_note=f"Reopened: {reason}",
    )
    session.add(new_version)

    # Update study status
    study_result = await session.execute(select(Study).where(Study.id == study_id))
    study = study_result.scalar_one_or_none()
    if study:
        study.status = StudyStatus.in_review

    # Audit
    await write_audit(
        session=session,
        actor=user,
        action="report.reopen",
        entity_type="report",
        entity_id=new_version.id,
        summary={"version": new_version.version, "reason": reason},
    )

    await session.commit()
    return new_version


async def diff_reports(
    session: AsyncSession,
    study_id: UUID,
    from_version: int,
    to_version: int,
) -> dict[str, object]:
    """Diff two report versions."""
    v_from = await get_report_version(session, study_id, from_version)
    v_to = await get_report_version(session, study_id, to_version)

    if not v_from or not v_to:
        raise ValueError("Version not found")

    content_from = v_from.content or {}
    content_to = v_to.content or {}

    # Diff findings
    findings_diff = []
    findings_from = content_from.get("findings", [])
    findings_to = content_to.get("findings", [])

    # Simple diff by index
    max_len = max(len(findings_from), len(findings_to))
    for i in range(max_len):
        f_from = findings_from[i] if i < len(findings_from) else None
        f_to = findings_to[i] if i < len(findings_to) else None

        if f_from != f_to:
            diff = {
                "index": i,
                "from": f_from,
                "to": f_to,
            }
            if f_from and f_to:
                # Word-level diff for text
                text_from = f_from.get("text", "") if isinstance(f_from, dict) else str(f_from)
                text_to = f_to.get("text", "") if isinstance(f_to, dict) else str(f_to)
                words_from = text_from.split()
                words_to = text_to.split()
                diff["text_diff"] = list(difflib.unified_diff(words_from, words_to, lineterm=""))
            findings_diff.append(diff)

    # Diff impression
    impression_from = content_from.get("impression", "")
    impression_to = content_to.get("impression", "")
    impression_diff = {
        "from": impression_from,
        "to": impression_to,
        "changed": impression_from != impression_to,
    }

    return {
        "from_version": from_version,
        "to_version": to_version,
        "findings_diff": findings_diff,
        "impression_diff": impression_diff,
    }