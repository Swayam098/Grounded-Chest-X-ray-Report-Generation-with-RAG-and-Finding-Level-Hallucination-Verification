"""Study schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class StudyCreateResponse(BaseModel):
    """Study creation response."""

    study_id: UUID
    accession_no: str
    status: str
    message: str


class StudyResponse(BaseModel):
    """Study response."""

    id: UUID
    accession_no: str
    patient_ref: str | None = None
    patient_age: int | None = None
    patient_sex: str | None = None
    clinical_note: str | None = None
    status: str
    uploaded_by_id: UUID
    assigned_to_id: UUID | None = None
    approved_by_id: UUID | None = None
    model_version: str | None = None
    processing_ms: int | None = None
    approved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class StudyListResponse(BaseModel):
    """Study list response."""

    id: UUID
    accession_no: str
    patient_ref: str | None = None
    patient_age: int | None = None
    patient_sex: str | None = None
    status: str
    uploaded_by_id: UUID
    created_at: datetime