"""Mock model provider for development."""

import hashlib
import random
import time
from collections.abc import Callable

from app.ml.base import (
    FindingResult,
    InferenceRequest,
    InferenceResult,
    SimilarCaseResult,
)
from app.ml.vocabulary import CHEXPERT_LABELS

STATUS_WEIGHTS = {"supported": 0.60, "uncertain": 0.25, "removed": 0.15}


class MockProvider:
    name = "mock"

    def infer(self, req: InferenceRequest, on_progress: Callable[[str, int], None]) -> InferenceResult:
        rng = random.Random(int(hashlib.sha256(req.image_path.encode()).hexdigest()[:8], 16))

        on_progress("preprocessing", 10)
        time.sleep(0.2)

        on_progress("retrieval", 30)
        time.sleep(0.4)

        findings: list[FindingResult] = []
        n_findings = rng.randint(3, 7)
        selected_labels = rng.sample(CHEXPERT_LABELS, n_findings)

        for label in selected_labels:
            status = rng.choices(
                ["supported", "uncertain", "removed"],
                weights=[60, 25, 15],
                k=1,
            )[0]

            classifier_prob = rng.uniform(0.4, 0.95) if status == "supported" else rng.uniform(0.2, 0.6)
            case_agreement = rng.uniform(0.3, 0.9)
            localization_score = rng.uniform(0.3, 0.9)

            confidence = 0.50 * classifier_prob + 0.25 * case_agreement + 0.25 * localization_score

            laterality = rng.choice(["left", "right", "bilateral", "none"])
            sentence = f"{label} is noted on the {laterality} side." if laterality != "none" else f"{label} is noted."

            bbox = (rng.uniform(0.1, 0.7), rng.uniform(0.1, 0.7), rng.uniform(0.1, 0.3), rng.uniform(0.1, 0.3))

            findings.append(
                FindingResult(
                    label=label,
                    laterality=laterality,
                    sentence_text=sentence,
                    status=status,
                    confidence=confidence,
                    classifier_prob=classifier_prob,
                    case_agreement=case_agreement,
                    localization_score=localization_score,
                    bbox=bbox,
                )
            )

        on_progress("generation", 60)
        time.sleep(0.4)

        on_progress("verification", 80)
        time.sleep(0.4)

        impression = "Findings as described above. Clinical correlation recommended."

        similar_cases = [
            SimilarCaseResult(
                source_case_id=f"case-{rng.randint(1, 100)}",
                similarity=rng.uniform(0.7, 0.95),
                report_text="Similar case report text.",
                findings_summary=[f"Finding {i}" for i in range(3)],
            )
            for _ in range(3)
        ]

        on_progress("finalizing", 100)
        time.sleep(0.2)

        return InferenceResult(
            model_version="mock-0.1",
            findings=findings,
            impression=impression,
            similar_cases=similar_cases,
        )
