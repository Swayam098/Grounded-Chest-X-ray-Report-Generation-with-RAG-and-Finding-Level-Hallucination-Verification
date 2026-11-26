"""Study service for upload and management."""

import hashlib
import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.study import Image, Job, JobKind, JobStatus, Study, StudyStatus
from app.db.models.user import User
from app.services.audit_service import write_audit


async def create_study_from_upload(
    session: AsyncSession,
    user: User,
    content: bytes,
    filename: str,
    storage,
    patient_ref: str | None = None,
    patient_age: int | None = None,
    patient_sex: str | None = None,
    clinical_note: str | None = None,
) -> Study:
    """Create a study from uploaded file."""
    import io

    from PIL import Image as PILImage

    # Decode and re-encode to clean PNG
    img = PILImage.open(io.BytesIO(content))
    img = img.convert("RGB")
    width, height = img.size

    # Create thumbnail
    thumb = img.copy()
    thumb.thumbnail((256, 256))
    thumb_buffer = io.BytesIO()
    thumb.save(thumb_buffer, format="JPEG", quality=85)
    thumb_bytes = thumb_buffer.getvalue()

    # Clean PNG
    png_buffer = io.BytesIO()
    img.save(png_buffer, format="PNG")
    png_bytes = png_buffer.getvalue()

    study_id = uuid.uuid4()
    accession_no = f"ACC-{datetime.now(UTC).strftime('%Y%m%d')}-{str(study_id)[:8].upper()}"

    # Store files
    original_key = f"studies/{study_id}/original.png"
    thumb_key = f"studies/{study_id}/thumb.jpg"

    await storage.put(original_key, png_bytes, "image/png")
    await storage.put(thumb_key, thumb_bytes, "image/jpeg")

    # Create study
    study = Study(
        id=study_id,
        accession_no=accession_no,
        patient_ref=patient_ref,
        patient_age=patient_age,
        patient_sex=patient_sex,
        clinical_note=clinical_note,
        status=StudyStatus.uploaded,
        uploaded_by_id=user.id,
    )
    session.add(study)

    # Create image
    image = Image(
        id=uuid.uuid4(),
        study_id=study_id,
        storage_key=original_key,
        thumbnail_key=thumb_key,
        width=width,
        height=height,
        mime="image/png",
        sha256=hashlib.sha256(png_bytes).hexdigest(),
        size_bytes=len(png_bytes),
    )
    session.add(image)

    # Create job
    job = Job(
        id=uuid.uuid4(),
        study_id=study_id,
        kind=JobKind.inference,
        status=JobStatus.queued,
    )
    session.add(job)

    await session.flush()

    # Audit
    await write_audit(
        session=session,
        actor=user,
        action="study.upload",
        entity_type="study",
        entity_id=study_id,
        summary={"accession_no": accession_no, "filename": filename},
    )

    await session.commit()

    return study
