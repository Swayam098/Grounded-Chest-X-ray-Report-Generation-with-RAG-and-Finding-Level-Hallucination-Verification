"""Celery tasks for inference."""

import json
from uuid import UUID

import redis
from sqlalchemy import select

from app.config import get_settings
from app.db.models.study import (
    AuthorType,
    Finding,
    FindingStatus,
    Image,
    Job,
    JobStatus,
    ReportStatus,
    ReportVersion,
    SimilarCase,
    Study,
    StudyStatus,
)
from app.db.session import async_session_maker
from app.ml.base import InferenceRequest
from app.ml.mock_provider import MockProvider
from app.storage.base import LocalStorageBackend

settings = get_settings()
redis_client = redis.from_url(settings.redis_url, decode_responses=True)


def publish_event(study_id: str, event: str, data: dict | None = None):
    """Publish SSE event via Redis."""
    channel = f"study:{study_id}"
    payload = {"event": event, "data": data or {}}
    redis_client.publish(channel, json.dumps(payload))


def get_provider():
    """Get model provider based on settings."""
    if settings.model_provider == "mock":
        return MockProvider()
    # Real provider would be loaded here
    raise ValueError(f"Unknown provider: {settings.model_provider}")


def get_storage():
    """Get storage backend."""
    return LocalStorageBackend(settings.storage_path)


async def run_inference_async(study_id: str, job_id: str):
    """Async inference implementation."""
    async with async_session_maker() as session:
        # Get study and image
        study_result = await session.execute(select(Study).where(Study.id == UUID(study_id)))
        study = study_result.scalar_one_or_none()
        if not study:
            return

        image_result = await session.execute(select(Image).where(Image.study_id == UUID(study_id)))
        image = image_result.scalar_one_or_none()
        if not image:
            return

        job_result = await session.execute(select(Job).where(Job.id == UUID(job_id)))
        job = job_result.scalar_one_or_none()
        if not job:
            return

        storage = get_storage()

        try:
            # Mark job running
            job.status = JobStatus.running
            job.started_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
            study.status = StudyStatus.processing
            await session.commit()
            publish_event(study_id, "job.running", {"stage": "preprocessing", "progress": 0})

            # Load image bytes
            image_bytes = await storage.get(image.storage_key)

            # Build request
            req = InferenceRequest(
                study_id=study_id,
                image_path=image.storage_key,
                patient_age=study.patient_age,
                patient_sex=study.patient_sex.value if study.patient_sex else None,
                clinical_note=study.clinical_note,
            )

            provider = get_provider()

            def on_progress(stage: str, progress: int):
                job.stage = stage
                job.progress = progress
                publish_event(study_id, "job.progress", {"stage": stage, "progress": progress})

            # Run inference
            result = provider.infer(req, on_progress)

            # Persist findings
            for finding in result.findings:
                f = Finding(
                    id=UUID(),
                    study_id=UUID(study_id),
                    label=finding.label,
                    sentence_text=finding.sentence_text,
                    laterality=finding.laterality,
                    status=FindingStatus(finding.status),
                    confidence=finding.confidence,
                    classifier_prob=finding.classifier_prob,
                    case_agreement=finding.case_agreement,
                    localization_score=finding.localization_score,
                    bbox=list(finding.bbox) if finding.bbox else None,
                )
                if finding.heatmap_png:
                    heatmap_key = f"studies/{study_id}/heatmaps/{f.id}.png"
                    await storage.put(heatmap_key, finding.heatmap_png, "image/png")
                    f.heatmap_key = heatmap_key
                session.add(f)

            # Persist similar cases
            for sc in result.similar_cases:
                sc_row = SimilarCase(
                    id=UUID(),
                    study_id=UUID(study_id),
                    rank=result.similar_cases.index(sc) + 1,
                    source_case_id=sc.source_case_id,
                    similarity=sc.similarity,
                    report_text=sc.report_text,
                    thumbnail_key=f"studies/{study_id}/similar/{sc.source_case_id}.png",
                    findings_summary=sc.findings_summary,
                )
                if sc.thumbnail_png:
                    await storage.put(sc_row.thumbnail_key, sc.thumbnail_png, "image/png")
                session.add(sc_row)

            # Persist report version 1
            report_content = {
                "findings": [
                    {"id": str(f.id), "finding_id": str(f.id), "text": f.sentence_text, "state": "kept"}
                    for f in result.findings
                    if f.status != "removed"
                ],
                "impression": result.impression,
            }
            rv = ReportVersion(
                id=UUID(),
                study_id=UUID(study_id),
                version=1,
                status=ReportStatus.draft,
                content=report_content,
                author_type=AuthorType.model,
                author_id=None,
            )
            session.add(rv)

            # Update study
            study.status = StudyStatus.draft_ready
            study.model_version = result.model_version
            job.status = JobStatus.succeeded
            job.finished_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
            job.progress = 100
            await session.commit()

            publish_event(study_id, "job.succeeded", {"model_version": result.model_version})

        except Exception as e:
            job.status = JobStatus.failed
            job.error = str(e)
            job.finished_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)
            study.status = StudyStatus.failed
            await session.commit()
            publish_event(study_id, "job.failed", {"error": str(e)})


from celery import shared_task


@shared_task(bind=True, max_retries=2)
def run_inference(self, study_id: str, job_id: str):
    """Celery task for running inference."""
    import asyncio

    try:
        asyncio.run(run_inference_async(study_id, job_id))
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60) from exc
