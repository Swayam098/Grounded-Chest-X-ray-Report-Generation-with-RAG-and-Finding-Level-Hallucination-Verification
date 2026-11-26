#!/usr/bin/env python3
"""Seed script for demo users and sample studies.

Run with: uv run python scripts/seed.py
"""

import asyncio
import base64
import hashlib
import random
import sys
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

# Add app to path
sys.path.append(str(Path(__file__).resolve().parents[1] / "apps" / "api"))

from sqlalchemy import select

from app.core.security import hash_password
from app.db.models.study import (
    AuthorType,
    Finding,
    FindingDecision,
    FindingStatus,
    Image,
    Job,
    JobKind,
    JobStatus,
    Laterality,
    PatientSex,
    ReportStatus,
    ReportVersion,
    SimilarCase,
    Study,
    StudyStatus,
)
from app.db.models.user import User, UserRole
from app.db.session import async_session_maker

# Sample PNG (1x1 transparent pixel) - will be used as placeholder images
SAMPLE_PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
SAMPLE_PNG = base64.b64decode(SAMPLE_PNG_BASE64)

# CheXpert labels from vocabulary
CHEXPERT_LABELS = [
    "Atelectasis",
    "Cardiomegaly",
    "Consolidation",
    "Edema",
    "Enlarged Cardiomediastinum",
    "Fracture",
    "Lung Lesion",
    "Lung Opacity",
    "No Finding",
    "Pleural Effusion",
    "Pleural Other",
    "Pneumonia",
    "Pneumothorax",
    "Support Devices",
]

# Sample similar case data
SAMPLE_SIMILAR_CASES = [
    {
        "source_case_id": "MIMIC-CXR-10000001",
        "similarity": 0.92,
        "report_text": "Frontal and lateral views of the chest demonstrate bilateral lower lobe infiltrates consistent with pneumonia. The cardiomediastinal silhouette is within normal limits. No pleural effusion identified.",
        "findings_summary": ["Pneumonia", "Consolidation", "Lung Opacity"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000002",
        "similarity": 0.89,
        "report_text": "PA and lateral chest radiographs show cardiomegaly with a CT ratio of approximately 0.55. Mild pulmonary vascular congestion is present. No focal consolidation identified.",
        "findings_summary": ["Cardiomegaly", "Edema", "Support Devices"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000003",
        "similarity": 0.87,
        "report_text": "Chest radiograph reveals a right-sided pleural effusion with associated compressive atelectasis of the right lower lobe. The left lung is clear. No pneumothorax.",
        "findings_summary": ["Pleural Effusion", "Atelectasis", "Lung Opacity"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000004",
        "similarity": 0.85,
        "report_text": "Portable AP chest radiograph shows an enlarged cardiomediastinal silhouette with bilateral pulmonary edema. Kerley B lines are visible. Small bilateral pleural effusions may be present.",
        "findings_summary": ["Enlarged Cardiomediastinum", "Edema", "Pleural Effusion"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000005",
        "similarity": 0.83,
        "report_text": "Frontal chest radiograph demonstrates a left apical pneumothorax measuring approximately 2 cm. No tension physiology. A small left pleural effusion is also noted.",
        "findings_summary": ["Pneumothorax", "Pleural Effusion", "Lung Opacity"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000006",
        "similarity": 0.81,
        "report_text": "Chest radiograph shows a right upper lobe lung lesion measuring approximately 3 cm with spiculated margins. No mediastinal mass. No hilar adenopathy.",
        "findings_summary": ["Lung Lesion", "Lung Opacity"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000007",
        "similarity": 0.79,
        "report_text": "PA chest radiograph reveals multiple right-sided rib fractures with associated pleural effusion. No pneumothorax identified. The cardiomediastinal silhouette is normal.",
        "findings_summary": ["Fracture", "Pleural Effusion", "Lung Opacity"],
    },
    {
        "source_case_id": "MIMIC-CXR-10000008",
        "similarity": 0.77,
        "report_text": "Frontal chest radiograph shows support devices including an endotracheal tube, right internal jugular central line, and nasogastric tube. Lung fields are clear.",
        "findings_summary": ["Support Devices", "No Finding"],
    },
]


def generate_accession_no() -> str:
    """Generate a unique accession number."""
    return f"ACC-{datetime.now(UTC).strftime('%Y%m%d')}-{random.randint(1000, 9999)}"


def generate_sha256(data: bytes) -> str:
    """Generate SHA256 hash of data."""
    return hashlib.sha256(data).hexdigest()


async def seed_users(session) -> tuple[User, User, User]:
    """Seed demo users and return them."""
    print("Seeding demo users...")

    # Admin user
    admin = User(
        id=uuid.uuid4(),
        email="admin@cxr-verify.local",
        full_name="Admin User",
        role=UserRole.admin,
        password_hash=hash_password("admin123"),
        is_active=True,
    )
    session.add(admin)

    # Doctor users
    doctor1 = User(
        id=uuid.uuid4(),
        email="dr.smith@cxr-verify.local",
        full_name="Dr. Sarah Smith",
        role=UserRole.doctor,
        password_hash=hash_password("doctor123"),
        is_active=True,
    )
    session.add(doctor1)

    doctor2 = User(
        id=uuid.uuid4(),
        email="dr.chen@cxr-verify.local",
        full_name="Dr. Michael Chen",
        role=UserRole.doctor,
        password_hash=hash_password("doctor123"),
        is_active=True,
    )
    session.add(doctor2)

    await session.flush()
    print(f"Created admin: {admin.email}")
    print(f"Created doctor: {doctor1.email}")
    print(f"Created doctor: {doctor2.email}")

    return admin, doctor1, doctor2


async def create_study_with_data(
    session,
    uploaded_by: User,
    assigned_to: User | None = None,
    days_ago: int = 0,
    status: StudyStatus = StudyStatus.approved,
    with_report: bool = True,
    with_findings: bool = True,
    with_similar_cases: bool = True,
) -> Study:
    """Create a study with all related data."""
    created_at = datetime.now(UTC) - timedelta(days=days_ago)

    # Create study
    study = Study(
        id=uuid.uuid4(),
        accession_no=generate_accession_no(),
        patient_ref=f"PAT-{random.randint(10000, 99999)}",
        patient_age=random.randint(25, 85),
        patient_sex=random.choice(["M", "F", "O"]),
        clinical_note=random.choice([
            "Chest pain, shortness of breath",
            "Follow-up for known pneumonia",
            "Pre-operative clearance",
            "Cough, fever for 3 days",
            "Trauma evaluation",
            "Routine screening",
            "Post-procedure check",
            None,
        ]),
        status=status,
        uploaded_by_id=uploaded_by.id,
        assigned_to_id=assigned_to.id if assigned_to else None,
        approved_by_id=assigned_to.id if status == StudyStatus.approved and assigned_to else None,
        model_version="mock-0.1",
        processing_ms=random.randint(1500, 3000),
        approved_at=datetime.now(UTC) - timedelta(days=days_ago - 1) if status == StudyStatus.approved else None,
        created_at=created_at,
    )
    session.add(study)
    await session.flush()

    # Create image
    image_sha256 = generate_sha256(SAMPLE_PNG)
    image = Image(
        id=uuid.uuid4(),
        study_id=study.id,
        storage_key=f"studies/{study.id}/image.png",
        thumbnail_key=f"studies/{study.id}/thumb.png",
        width=1024,
        height=1024,
        mime="image/png",
        sha256=image_sha256,
        size_bytes=len(SAMPLE_PNG),
        created_at=created_at,
    )
    session.add(image)

    # Create job
    job = Job(
        id=uuid.uuid4(),
        study_id=study.id,
        kind=JobKind.inference,
        status=JobStatus.succeeded if status != StudyStatus.failed else JobStatus.failed,
        stage="finalizing" if status != StudyStatus.failed else "error",
        progress=100 if status != StudyStatus.failed else 50,
        attempts=1,
        celery_task_id=f"task-{uuid.uuid4().hex[:8]}",
        started_at=created_at + timedelta(minutes=1),
        finished_at=created_at + timedelta(minutes=3),
        created_at=created_at,
    )
    if status == StudyStatus.failed:
        job.error = "Model inference timed out"
        job.finished_at = created_at + timedelta(minutes=5)
    session.add(job)

    if with_findings:
        # Create findings (3-7 per study)
        n_findings = random.randint(3, 7)
        selected_labels = random.sample(CHEXPERT_LABELS, n_findings)

        for i, label in enumerate(selected_labels):
            # Weighted status distribution
            status_roll = random.random()
            if status_roll < 0.60:
                finding_status = FindingStatus.supported
                classifier_prob = random.uniform(0.6, 0.95)
            elif status_roll < 0.85:
                finding_status = FindingStatus.uncertain
                classifier_prob = random.uniform(0.3, 0.6)
            else:
                finding_status = FindingStatus.removed
                classifier_prob = random.uniform(0.1, 0.4)

            case_agreement = random.uniform(0.3, 0.9)
            localization_score = random.uniform(0.3, 0.9)
            confidence = 0.50 * classifier_prob + 0.25 * case_agreement + 0.25 * localization_score

            laterality = random.choice(list(Laterality))
            sentence = f"{label} is noted on the {laterality.value} side." if laterality != Laterality.none else f"{label} is noted."

            bbox = [
                random.uniform(0.1, 0.7),
                random.uniform(0.1, 0.7),
                random.uniform(0.1, 0.3),
                random.uniform(0.1, 0.3),
            ]

            finding = Finding(
                id=uuid.uuid4(),
                study_id=study.id,
                label=label,
                sentence_text=sentence,
                laterality=laterality,
                status=finding_status,
                confidence=confidence,
                classifier_prob=classifier_prob,
                case_agreement=case_agreement,
                localization_score=localization_score,
                heatmap_key=f"studies/{study.id}/heatmap_{label.lower().replace(' ', '_')}.png",
                bbox=bbox,
                decision=FindingDecision.pending,
                created_at=created_at + timedelta(minutes=2),
            )
            session.add(finding)

            # Add clinician decisions for some findings (especially for approved studies)
            if status == StudyStatus.approved and random.random() < 0.7:
                # Clinician decision - sometimes override model
                if random.random() < 0.2:  # 20% override rate
                    finding.decision = random.choice([FindingDecision.accepted, FindingDecision.rejected])
                    finding.override_note = "Clinical correlation suggested"
                    finding.decided_by_id = assigned_to.id if assigned_to else uploaded_by.id
                    finding.decided_at = created_at + timedelta(days=1)
                else:
                    finding.decision = FindingDecision.accepted
                    finding.decided_by_id = assigned_to.id if assigned_to else uploaded_by.id
                    finding.decided_at = created_at + timedelta(days=1)

    if with_report:
        # Create initial model report version
        n_findings_in_report = random.randint(3, 6)
        report_findings = []
        for j in range(n_findings_in_report):
            label = random.choice(CHEXPERT_LABELS)
            laterality = random.choice(list(Laterality))
            report_findings.append({
                "label": label,
                "text": f"{label} is noted on the {laterality.value} side." if laterality != Laterality.none else f"{label} is noted.",
                "status": random.choice(["supported", "uncertain", "removed"]),
            })

        model_report = ReportVersion(
            id=uuid.uuid4(),
            study_id=study.id,
            version=1,
            status=ReportStatus.draft if status != StudyStatus.approved else ReportStatus.approved,
            content={
                "findings": report_findings,
                "impression": "Findings as described above. Clinical correlation recommended.",
            },
            author_type=AuthorType.model,
            author_id=None,
            change_note="Initial AI-generated draft report",
            created_at=created_at + timedelta(minutes=3),
        )
        session.add(model_report)

        # Create edited version for some studies
        if status in [StudyStatus.in_review, StudyStatus.approved] and random.random() < 0.8:
            # Clinician edited the report
            edited_findings = []
            for rf in report_findings:
                # Sometimes modify findings
                if random.random() < 0.3:
                    edited_findings.append({
                        "label": rf["label"],
                        "text": rf["text"] + " (clinician confirmed)",
                        "status": "supported",
                    })
                else:
                    edited_findings.append(rf)

            edited_report = ReportVersion(
                id=uuid.uuid4(),
                study_id=study.id,
                version=2,
                status=ReportStatus.edited if status == StudyStatus.in_review else ReportStatus.approved,
                content={
                    "findings": edited_findings,
                    "impression": "Findings as described above. Clinical correlation recommended. Follow-up recommended.",
                },
                author_type=AuthorType.user,
                author_id=assigned_to.id if assigned_to else uploaded_by.id,
                change_note="Clinician reviewed and confirmed findings",
                created_at=created_at + timedelta(days=1),
            )
            session.add(edited_report)

    if with_similar_cases:
        # Create similar cases (2-4 per study)
        n_cases = random.randint(2, 4)
        selected_cases = random.sample(SAMPLE_SIMILAR_CASES, n_cases)

        for rank, case_data in enumerate(selected_cases, 1):
            similar_case = SimilarCase(
                id=uuid.uuid4(),
                study_id=study.id,
                rank=rank,
                source_case_id=case_data["source_case_id"],
                similarity=case_data["similarity"],
                report_text=case_data["report_text"],
                thumbnail_key=f"similar_cases/{case_data['source_case_id']}_thumb.png",
                findings_summary=case_data["findings_summary"],
                created_at=created_at + timedelta(minutes=2),
            )
            session.add(similar_case)

    return study


async def seed_studies(session, admin: User, doctor1: User, doctor2: User):
    """Seed sample studies with varied data for analytics."""
    print("\nSeeding sample studies...")

    # Create studies across different time periods and statuses
    # Last 30 days - enough data for 30d range
    studies_config = [
        # Recent studies (last 7 days) - various statuses
        {"days_ago": 1, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 2, "status": StudyStatus.approved, "assigned_to": doctor2},
        {"days_ago": 3, "status": StudyStatus.draft_ready, "assigned_to": doctor1},
        {"days_ago": 4, "status": StudyStatus.in_review, "assigned_to": doctor2},
        {"days_ago": 5, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 6, "status": StudyStatus.approved, "assigned_to": doctor2},
        {"days_ago": 7, "status": StudyStatus.failed, "assigned_to": doctor1},
        # 7-30 days ago
        {"days_ago": 10, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 12, "status": StudyStatus.approved, "assigned_to": doctor2},
        {"days_ago": 14, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 16, "status": StudyStatus.draft_ready, "assigned_to": doctor2},
        {"days_ago": 18, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 20, "status": StudyStatus.in_review, "assigned_to": doctor2},
        {"days_ago": 22, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 24, "status": StudyStatus.approved, "assigned_to": doctor2},
        {"days_ago": 26, "status": StudyStatus.failed, "assigned_to": doctor1},
        {"days_ago": 28, "status": StudyStatus.approved, "assigned_to": doctor1},
        {"days_ago": 30, "status": StudyStatus.approved, "assigned_to": doctor2},
    ]

    # Add some uploaded by admin as well
    for i, config in enumerate(studies_config):
        uploaded_by = admin if i % 3 == 0 else random.choice([doctor1, doctor2])
        await create_study_with_data(session, uploaded_by=uploaded_by, **config)

    # Add more studies for 90d range (up to 90 days ago)
    for days_ago in [35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]:
        uploaded_by = random.choice([admin, doctor1, doctor2])
        assigned_to = random.choice([doctor1, doctor2]) if random.random() < 0.7 else None
        status = random.choices(
            [StudyStatus.approved, StudyStatus.draft_ready, StudyStatus.in_review, StudyStatus.failed],
            weights=[0.6, 0.15, 0.15, 0.1],
            k=1
        )[0]
        await create_study_with_data(
            session,
            uploaded_by=uploaded_by,
            assigned_to=assigned_to,
            days_ago=days_ago,
            status=status,
        )

    print(f"Created {len(studies_config) + 12} studies with findings, reports, and similar cases")


async def main():
    """Main seeding function."""
    print("Starting database seeding...\n")

    async with async_session_maker() as session:
        # Check if users exist, create if not
        result = await session.execute(select(User).where(User.email == "admin@cxr-verify.local"))
        existing_admin = result.scalar_one_or_none()

        if existing_admin:
            print("Users already exist, fetching them...")
            result = await session.execute(select(User).where(User.email == "admin@cxr-verify.local"))
            admin = result.scalar_one()
            result = await session.execute(select(User).where(User.email == "dr.smith@cxr-verify.local"))
            doctor1 = result.scalar_one()
            result = await session.execute(select(User).where(User.email == "dr.chen@cxr-verify.local"))
            doctor2 = result.scalar_one()
        else:
            # Seed users
            admin, doctor1, doctor2 = await seed_users(session)

        # Check if studies exist
        from app.db.models.study import Study
        result = await session.execute(select(Study))
        existing_studies = result.scalars().all()

        if existing_studies:
            print(f"Database already has {len(existing_studies)} studies. Skipping study seeding...")
        else:
            # Seed studies
            await seed_studies(session, admin, doctor1, doctor2)

        # Commit all changes
        await session.commit()
        print("\nSeeding complete!")


if __name__ == "__main__":
    asyncio.run(main())