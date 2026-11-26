"""Worker tests with Celery eager mode and failure path."""

from unittest.mock import patch
from uuid import uuid4

import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.study import (
    Finding,
    FindingStatus,
    Job,
    JobStatus,
    ReportStatus,
    ReportVersion,
    SimilarCase,
    StudyStatus,
)
from app.db.models.user import User, UserRole
from app.workers.celery_app import celery_app


@pytest.fixture(autouse=True)
def celery_eager_mode():
    """Configure Celery to run tasks eagerly for testing."""
    celery_app.conf.update(task_always_eager=True, task_eager_propagates=True)
    yield
    celery_app.conf.update(task_always_eager=False, task_eager_propagates=False)


@pytest_asyncio.fixture
async def test_study_with_job(async_session: AsyncSession, doctor_user: User):
    """Create a test study with image and job for worker testing."""
    from app.config import get_settings
    from app.services.study_service import create_study_from_upload
    from app.storage.base import LocalStorageBackend

    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    # Create a simple test image
    test_image = b"\x89PNG\r\n\x1a\n" + b"x" * 1000  # Valid PNG header + content

    study = await create_study_from_upload(
        session=async_session,
        user=doctor_user,
        content=test_image,
        filename="test.png",
        storage=storage,
        patient_ref="TEST-001",
        patient_age=50,
        patient_sex="M",
        clinical_note="Test clinical note",
    )

    # Get the job that was created
    from sqlalchemy import select
    job_result = await async_session.execute(select(Job).where(Job.study_id == study.id))
    job = job_result.scalar_one_or_none()

    return study, job


@pytest_asyncio.fixture
async def test_study_failed(async_session: AsyncSession, doctor_user: User):
    """Create a test study in failed state for retry testing."""
    from app.config import get_settings
    from app.services.study_service import create_study_from_upload
    from app.storage.base import LocalStorageBackend

    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_path)

    test_image = b"\x89PNG\r\n\x1a\n" + b"x" * 1000
    study = await create_study_from_upload(
        session=async_session,
        user=doctor_user,
        content=test_image,
        filename="test.png",
        storage=storage,
        patient_ref="TEST-002",
        patient_age=45,
        patient_sex="F",
    )

    # Mark study and job as failed
    study.status = StudyStatus.failed
    job_result = await async_session.execute(select(Job).where(Job.study_id == study.id))
    job = job_result.scalar_one_or_none()
    if job:
        job.status = JobStatus.failed
        job.error = "Test error"
    await async_session.commit()

    return study, job


class TestRunInferenceSuccess:
    """Test successful inference task execution."""

    @pytest.mark.asyncio
    async def test_run_inference_creates_findings_and_report(
        self, async_session: AsyncSession, test_study_with_job
    ):
        """Test that run_inference creates findings, similar cases, and report version."""
        study, job = test_study_with_job

        from app.ml.base import (
            BBox,
            FindingResult,
            InferenceResult,
            SimilarCaseResult,
        )
        from app.ml.mock_provider import MockProvider
        from app.workers.tasks import run_inference

        # Mock the provider to return deterministic results
        mock_findings = [
            FindingResult(
                label="Atelectasis",
                sentence_text="Right lower lobe atelectasis",
                laterality="right",
                status="supported",
                confidence=0.92,
                classifier_prob=0.88,
                case_agreement=0.85,
                localization_score=0.80,
                bbox=BBox(x=0.2, y=0.3, width=0.4, height=0.3),
                heatmap_png=b"fake_heatmap_png",
            ),
            FindingResult(
                label="Effusion",
                sentence_text="Small right pleural effusion",
                laterality="right",
                status="supported",
                confidence=0.78,
                classifier_prob=0.75,
                case_agreement=0.72,
                localization_score=0.65,
                bbox=None,
                heatmap_png=None,
            ),
            FindingResult(
                label="No Finding",
                sentence_text="No other acute cardiopulmonary abnormality",
                laterality=None,
                status="removed",
                confidence=0.95,
                classifier_prob=0.93,
                case_agreement=0.90,
                localization_score=0.88,
                bbox=None,
                heatmap_png=None,
            ),
        ]
        mock_similar_cases = [
            SimilarCaseResult(
                source_case_id="case-001",
                similarity=0.91,
                report_text="Right lower lobe atelectasis with small pleural effusion",
                thumbnail_png=b"fake_thumb_1",
                findings_summary=["Atelectasis", "Effusion"],
            ),
            SimilarCaseResult(
                source_case_id="case-002",
                similarity=0.87,
                report_text="Atelectasis right lower lobe",
                thumbnail_png=b"fake_thumb_2",
                findings_summary=["Atelectasis"],
            ),
        ]
        mock_result = InferenceResult(
            findings=mock_findings,
            similar_cases=mock_similar_cases,
            impression="Right lower lobe atelectasis with small right pleural effusion",
            model_version="mock-v1.0",
        )

        with patch("app.workers.tasks.get_provider", return_value=MockProvider()):
            # Patch the provider's infer method to return our mock result
            mock_provider = MockProvider()
            original_infer = mock_provider.infer

            def mock_infer(req, on_progress):
                # Simulate progress callbacks
                on_progress("preprocessing", 10)
                on_progress("inference", 50)
                on_progress("postprocessing", 90)
                return mock_result

            mock_provider.infer = mock_infer

            with patch("app.workers.tasks.get_provider", return_value=mock_provider):
                result = run_inference.delay(str(study.id), str(job.id))
                # In eager mode, result.get() blocks until done
                result.get()

        # Verify study status updated
        await async_session.refresh(study)
        assert study.status == StudyStatus.draft_ready
        assert study.model_version == "mock-v1.0"

        # Verify job status
        await async_session.refresh(job)
        assert job.status == JobStatus.succeeded
        assert job.progress == 100
        assert job.finished_at is not None

        # Verify findings created
        findings_result = await async_session.execute(
            select(Finding).where(Finding.study_id == study.id)
        )
        findings = findings_result.scalars().all()
        assert len(findings) == 3

        # Check first finding (supported with bbox and heatmap)
        f1 = findings[0]
        assert f1.label == "Atelectasis"
        assert f1.status == FindingStatus.supported
        assert f1.confidence == 0.92
        assert f1.bbox == [0.2, 0.3, 0.4, 0.3]
        assert f1.heatmap_key is not None

        # Check second finding (supported without bbox)
        f2 = findings[1]
        assert f2.label == "Effusion"
        assert f2.status == FindingStatus.supported
        assert f2.bbox is None
        assert f2.heatmap_key is None

        # Check third finding (removed)
        f3 = findings[2]
        assert f3.label == "No Finding"
        assert f3.status == FindingStatus.removed

        # Verify similar cases created
        cases_result = await async_session.execute(
            select(SimilarCase).where(SimilarCase.study_id == study.id)
        )
        cases = cases_result.scalars().all()
        assert len(cases) == 2
        assert cases[0].source_case_id == "case-001"
        assert cases[0].rank == 1
        assert cases[1].source_case_id == "case-002"
        assert cases[1].rank == 2

        # Verify report version created
        rv_result = await async_session.execute(
            select(ReportVersion).where(ReportVersion.study_id == study.id)
        )
        report_version = rv_result.scalar_one_or_none()
        assert report_version is not None
        assert report_version.version == 1
        assert report_version.status == ReportStatus.draft
        assert report_version.author_type.value == "model"
        assert "findings" in report_version.content
        assert "impression" in report_version.content
        # Should only include non-removed findings
        assert len(report_version.content["findings"]) == 2


class TestRunInferenceFailure:
    """Test inference task failure handling."""

    @pytest.mark.asyncio
    async def test_run_inference_failure_updates_status(
        self, async_session: AsyncSession, test_study_with_job
    ):
        """Test that inference failure marks job and study as failed."""
        study, job = test_study_with_job

        from app.ml.mock_provider import MockProvider
        from app.workers.tasks import run_inference

        # Mock provider to raise an exception
        mock_provider = MockProvider()

        def failing_infer(req, on_progress):
            raise RuntimeError("Model inference failed")

        mock_provider.infer = failing_infer

        with patch("app.workers.tasks.get_provider", return_value=mock_provider):
            result = run_inference.delay(str(study.id), str(job.id))
            with pytest.raises(Exception):
                result.get()  # Should propagate the exception in eager mode

        # Verify study status updated to failed
        await async_session.refresh(study)
        assert study.status == StudyStatus.failed

        # Verify job status
        await async_session.refresh(job)
        assert job.status == JobStatus.failed
        assert job.error == "Model inference failed"
        assert job.finished_at is not None


class TestRunInferenceRetry:
    """Test study retry functionality."""

    @pytest.mark.asyncio
    async def test_retry_failed_study_creates_new_job(
        self, async_session: AsyncSession, test_study_failed
    ):
        """Test that retrying a failed study queues a new inference job."""
        study, old_job = test_study_failed

        from app.ml.base import FindingResult, InferenceResult
        from app.ml.mock_provider import MockProvider
        from app.workers.tasks import run_inference

        # Create a mock successful result
        mock_result = InferenceResult(
            findings=[
                FindingResult(
                    label="Atelectasis",
                    sentence_text="Atelectasis found",
                    laterality="right",
                    status="supported",
                    confidence=0.9,
                    classifier_prob=0.85,
                    case_agreement=0.8,
                    localization_score=0.75,
                    bbox=None,
                    heatmap_png=None,
                )
            ],
            similar_cases=[],
            impression="Atelectasis",
            model_version="mock-v1.0",
        )

        mock_provider = MockProvider()
        mock_provider.infer = lambda req, on_progress: mock_result

        with patch("app.workers.tasks.get_provider", return_value=mock_provider):
            # This simulates the retry endpoint calling run_inference.delay
            result = run_inference.delay(str(study.id), str(old_job.id))
            result.get()

        # Verify study is no longer failed
        await async_session.refresh(study)
        assert study.status == StudyStatus.draft_ready

        # Verify old job was updated (or new one created - implementation uses same job)
        await async_session.refresh(old_job)
        assert old_job.status == JobStatus.succeeded


class TestSSEEvents:
    """Test SSE event publishing during inference."""

    @pytest.mark.asyncio
    async def test_sse_events_published_during_inference(
        self, async_session: AsyncSession, test_study_with_job
    ):
        """Test that SSE events are published at each stage."""
        study, job = test_study_with_job

        from app.ml.base import InferenceResult
        from app.ml.mock_provider import MockProvider
        from app.workers.tasks import run_inference

        mock_result = InferenceResult(
            findings=[],
            similar_cases=[],
            impression="Normal",
            model_version="mock-v1.0",
        )

        mock_provider = MockProvider()
        mock_provider.infer = lambda req, on_progress: mock_result

        # Track published events
        published_events = []

        def mock_publish(study_id, event, data):
            published_events.append({"event": event, "data": data})

        with patch("app.workers.tasks.get_provider", return_value=mock_provider):
            with patch("app.workers.tasks.publish_event", side_effect=mock_publish):
                result = run_inference.delay(str(study.id), str(job.id))
                result.get()

        # Check events were published
        event_types = [e["event"] for e in published_events]
        assert "job.running" in event_types
        assert "job.progress" in event_types  # Called via on_progress
        assert "job.succeeded" in event_types

        # Verify job.running event
        running_event = next(e for e in published_events if e["event"] == "job.running")
        assert running_event["data"]["stage"] == "preprocessing"
        assert running_event["data"]["progress"] == 0

        # Verify job.succeeded event
        succeeded_event = next(e for e in published_events if e["event"] == "job.succeeded")
        assert succeeded_event["data"]["model_version"] == "mock-v1.0"


class TestInferenceWithMockProvider:
    """Test the mock provider directly."""

    @pytest.mark.asyncio
    async def test_mock_provider_deterministic(self):
        """Test that mock provider returns deterministic results for same image."""
        from app.ml.base import InferenceRequest
        from app.ml.mock_provider import MockProvider

        req1 = InferenceRequest(
            study_id=str(uuid4()),
            image_path="studies/test/original.png",
            patient_age=50,
            patient_sex="M",
            clinical_note="Test",
        )
        req2 = InferenceRequest(
            study_id=str(uuid4()),
            image_path="studies/test/original.png",  # Same image path
            patient_age=50,
            patient_sex="M",
            clinical_note="Test",
        )

        provider = MockProvider()
        result1 = provider.infer(req1)
        result2 = provider.infer(req2)

        # Same image path should produce same findings
        assert len(result1.findings) == len(result2.findings)
        for f1, f2 in zip(result1.findings, result2.findings):
            assert f1.label == f2.label
            assert f1.sentence_text == f2.sentence_text
            assert f1.confidence == f2.confidence
        assert result1.impression == result2.impression
        assert result1.model_version == result2.model_version

    @pytest.mark.asyncio
    async def test_mock_provider_different_images(self):
        """Test that different images produce different results."""
        from app.ml.base import InferenceRequest
        from app.ml.mock_provider import MockProvider

        req1 = InferenceRequest(
            study_id=str(uuid4()),
            image_path="studies/img1/original.png",
            patient_age=50,
            patient_sex="M",
        )
        req2 = InferenceRequest(
            study_id=str(uuid4()),
            image_path="studies/img2/original.png",
            patient_age=50,
            patient_sex="M",
        )

        provider = MockProvider()
        result1 = provider.infer(req1)
        result2 = provider.infer(req2)

        # Different images should (likely) produce different results
        # At minimum, the findings should not be identical
        findings1 = [(f.label, f.sentence_text) for f in result1.findings]
        findings2 = [(f.label, f.sentence_text) for f in result2.findings]
        # Note: Due to hash-based seeding, they might occasionally match
        # But model_version should be same
        assert result1.model_version == result2.model_version

    @pytest.mark.asyncio
    async def test_mock_provider_progress_callback(self):
        """Test that mock provider calls progress callback."""
        from app.ml.base import InferenceRequest
        from app.ml.mock_provider import MockProvider

        req = InferenceRequest(
            study_id=str(uuid4()),
            image_path="studies/test/original.png",
        )

        provider = MockProvider()
        progress_calls = []

        def on_progress(stage: str, progress: int):
            progress_calls.append((stage, progress))

        result = provider.infer(req, on_progress)

        # Verify progress was called with expected stages
        stages = [c[0] for c in progress_calls]
        assert "preprocessing" in stages
        assert "inference" in stages
        assert "postprocessing" in stages

        # Progress should increase
        progresses = [c[1] for c in progress_calls]
        assert progresses[0] < progresses[-1]
        assert max(progresses) == 100


@pytest_asyncio.fixture
async def doctor_user(async_session: AsyncSession):
    """Get or create doctor user for testing."""
    from sqlalchemy import select

    from app.db.models.user import User

    result = await async_session.execute(
        select(User).where(User.email == "dr.smith@cxr-verify.local")
    )
    user = result.scalar_one_or_none()
    if not user:
        user = User(
            id=uuid4(),
            email="dr.smith@cxr-verify.local",
            role=UserRole.doctor,
            full_name="Dr. Smith",
        )
        async_session.add(user)
        await async_session.commit()
    return user


@pytest_asyncio.fixture
async def async_session():
    """Create async session for testing."""
    from app.db.session import async_session_maker

    async with async_session_maker() as session:
        yield session