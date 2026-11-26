"""Studies router for upload and management."""

import asyncio
import json
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.deps import get_current_user, get_session, require_role
from app.db.models.study import Image, Job, Study, StudyStatus
from app.db.models.user import User, UserRole
from app.schemas.study import StudyCreateResponse
from app.services.study_service import create_study_from_upload
from app.storage.base import LocalStorageBackend
from app.workers.tasks import run_inference

router = APIRouter(prefix="/studies", tags=["studies"])

ALLOWED_MIME_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "application/dicom",
    "application/octet-stream",
}
MAX_FILE_SIZE = 10 * 1024 * 1024


async def validate_upload_file(file: UploadFile) -> bytes:
    """Validate and read uploaded file."""
    settings = get_settings()
    max_size = getattr(settings, "max_upload_size_mb", 10) * 1024 * 1024

    content = await file.read()

    if len(content) > max_size:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "error": {
                    "code": "FILE_TOO_LARGE",
                    "message": f"File size exceeds maximum of {max_size / (1024 * 1024)} MB",
                    "details": {"max_size_mb": max_size / (1024 * 1024)},
                }
            },
        )

    content_type = file.content_type or ""
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={
                "error": {
                    "code": "UNSUPPORTED_FILE",
                    "message": f"Unsupported file type: {content_type}",
                    "details": {"allowed_types": list(ALLOWED_MIME_TYPES)},
                }
            },
        )

    filename_lower = (file.filename or "").lower()

    if content_type == "image/png" or filename_lower.endswith(".png"):
        if not content.startswith(b"\x89PNG\r\n\x1a\n"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error": {
                        "code": "INVALID_FILE",
                        "message": "File is not a valid PNG image",
                        "details": {},
                    }
                },
            )

    if content_type in ("image/jpeg", "image/jpg") or filename_lower.endswith((".jpg", ".jpeg")):
        if not content.startswith(b"\xff\xd8\xff"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error": {
                        "code": "INVALID_FILE",
                        "message": "File is not a valid JPEG image",
                        "details": {},
                    }
                },
            )

    return content


@router.post("", response_model=StudyCreateResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_study(
    file: UploadFile = File(...),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor, UserRole.admin)),
) -> StudyCreateResponse:
    """Upload a chest X-ray study."""
    content = await validate_upload_file(file)

    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    study = await create_study_from_upload(
        session=session,
        user=user,
        content=content,
        filename=file.filename or "upload",
        storage=storage,
    )

    from sqlalchemy import select
    job_result = await session.execute(select(Job).where(Job.study_id == study.id))
    job = job_result.scalar_one_or_none()
    if job:
        run_inference.delay(str(study.id), str(job.id))

    return StudyCreateResponse(
        study_id=study.id,
        accession_no=study.accession_no,
        status=study.status.value,
        message="Study uploaded successfully. Inference will start shortly.",
    )


@router.get("", response_model=dict)
async def list_studies(
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
    page: int = 1,
    page_size: int = 25,
    status: str | None = None,
):
    """List studies with pagination."""
    from sqlalchemy import func, select

    query = select(Study)
    if status:
        query = query.where(Study.status == status)

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await session.execute(count_query)
    total = total_result.scalar() or 0

    query = query.order_by(Study.created_at.desc())
    query = query.offset((page - 1) * page_size).limit(page_size)

    result = await session.execute(query)
    studies = result.scalars().all()

    items = []
    for s in studies:
        items.append({
            "id": s.id,
            "accession_no": s.accession_no,
            "patient_ref": s.patient_ref,
            "patient_age": s.patient_age,
            "patient_sex": s.patient_sex.value if s.patient_sex else None,
            "status": s.status.value,
            "uploaded_by_id": s.uploaded_by_id,
            "created_at": s.created_at,
        })

    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.get("/{study_id}")
async def get_study(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get study details."""
    from sqlalchemy import select

    result = await session.execute(select(Study).where(Study.id == study_id))
    study = result.scalar_one_or_none()
    if not study:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Study not found", "details": {}}})

    return {
        "id": study.id,
        "accession_no": study.accession_no,
        "patient_ref": study.patient_ref,
        "patient_age": study.patient_age,
        "patient_sex": study.patient_sex.value if study.patient_sex else None,
        "clinical_note": study.clinical_note,
        "status": study.status.value,
        "uploaded_by_id": study.uploaded_by_id,
        "model_version": study.model_version,
        "processing_ms": study.processing_ms,
        "created_at": study.created_at,
        "updated_at": study.updated_at,
    }


@router.get("/{study_id}/image")
async def get_study_image(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get original study image."""
    from sqlalchemy import select
    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    result = await session.execute(select(Image).where(Image.study_id == study_id))
    image = result.scalar_one_or_none()
    if not image:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Image not found", "details": {}}})

    data = await storage.get(image.storage_key)
    return Response(content=data, media_type="image/png")


@router.get("/{study_id}/thumbnail")
async def get_study_thumbnail(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get study thumbnail."""
    from sqlalchemy import select
    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    result = await session.execute(select(Image).where(Image.study_id == study_id))
    image = result.scalar_one_or_none()
    if not image:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Image not found", "details": {}}})

    data = await storage.get(image.thumbnail_key)
    return Response(content=data, media_type="image/jpeg")


@router.get("/{study_id}/events")
async def study_events(
    study_id: UUID,
    token: str | None = None,
    session: AsyncSession = Depends(get_session),
):
    """SSE stream for job events."""
    import redis.asyncio as aioredis

    settings = get_settings()
    redis_client = aioredis.from_url(settings.redis_url, decode_responses=True)

    async def event_generator():
        pubsub = redis_client.pubsub()
        await pubsub.subscribe(f"study:{study_id}")
        try:
            while True:
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
                if message:
                    data = json.loads(message["data"])
                    yield f"event: {data['event']}\ndata: {json.dumps(data['data'])}\n\n"
                    if data["event"] in ("job.succeeded", "job.failed"):
                        break
                else:
                    yield ": heartbeat\n\n"
                await asyncio.sleep(0.5)
        finally:
            await pubsub.unsubscribe(f"study:{study_id}")
            await redis_client.close()

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/{study_id}/retry")
async def retry_study(
    study_id: UUID,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(require_role(UserRole.doctor, UserRole.admin)),
):
    """Retry a failed study."""
    from sqlalchemy import select

    result = await session.execute(select(Study).where(Study.id == study_id))
    study = result.scalar_one_or_none()
    if not study:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Study not found", "details": {}}})

    if study.status != StudyStatus.failed:
        raise HTTPException(status_code=400, detail={"error": {"code": "INVALID_STATE", "message": "Study is not in failed state", "details": {}}})

    job_result = await session.execute(select(Job).where(Job.study_id == study_id))
    job = job_result.scalar_one_or_none()
    if job:
        run_inference.delay(str(study.id), str(job.id))

    return {"message": "Retry queued", "study_id": study_id}
