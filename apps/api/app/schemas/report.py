"""Report schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class ReportFinding(BaseModel):
    """A finding in a report."""

    id: str
    finding_id: UUID | None = None
    text: str
    state: str = "kept"  # kept, removed, edited


class ReportContent(BaseModel):
    """Report content schema."""

    findings: list[ReportFinding] = Field(default_factory=list)
    impression: str = ""


class ReportResponse(BaseModel):
    """Report response."""

    study_id: UUID
    version: int
    status: str
    content: dict[str, object]
    author: dict[str, object]
    created_at: datetime
    change_note: str | None = None


class ReportUpdateRequest(BaseModel):
    """Report update request."""

    base_version: int
    content: ReportContent
    change_note: str | None = None


class ReportApproveRequest(BaseModel):
    """Report approve request."""

    version: int
    attestation: bool = False


class ReportReopenRequest(BaseModel):
    """Report reopen request."""

    reason: str


class ReportVersionSummary(BaseModel):
    """Report version summary."""

    version: int
    status: str
    author_type: str
    author_id: UUID | None = None
    author_name: str | None = None
    created_at: datetime
    change_note: str | None = None


class ReportVersionsResponse(BaseModel):
    """Report versions list response."""

    items: list[ReportVersionSummary]
    total: int


class ReportDiffResponse(BaseModel):
    """Report diff response."""

    from_version: int
    to_version: int
    findings_diff: list[dict[str, object]]
    impression_diff: dict[str, object]


class FindingResponse(BaseModel):
    """Finding response."""

    id: UUID
    label: str
    laterality: str
    sentence_text: str
    status: str
    confidence: float
    evidence: dict[str, object]
    decision: str
    override_note: str | None = None


class FindingUpdateRequest(BaseModel):
    """Finding update request."""

    decision: str  # accepted, rejected, pending
    override_note: str | None = None


class SimilarCaseResponse(BaseModel):
    """Similar case response."""

    rank: int
    source_case_id: str
    similarity: float
    report_text: str
    thumbnail_url: str
    findings_summary: list[str]