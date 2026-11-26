"""Model provider protocol."""

from collections.abc import Callable
from typing import Protocol

from pydantic import BaseModel


class InferenceRequest(BaseModel):
    study_id: str
    image_path: str
    patient_age: int | None = None
    patient_sex: str | None = None
    clinical_note: str | None = None


class FindingResult(BaseModel):
    label: str
    laterality: str
    sentence_text: str
    status: str
    confidence: float
    classifier_prob: float
    case_agreement: float
    localization_score: float
    heatmap_png: bytes | None = None
    bbox: tuple[float, float, float, float] | None = None


class SimilarCaseResult(BaseModel):
    source_case_id: str
    similarity: float
    report_text: str
    thumbnail_png: bytes | None = None
    findings_summary: list[str] = []


class InferenceResult(BaseModel):
    model_version: str
    findings: list[FindingResult]
    impression: str
    similar_cases: list[SimilarCaseResult]


class ModelProvider(Protocol):
    name: str

    def infer(
        self, req: InferenceRequest, on_progress: Callable[[str, int], None]
    ) -> InferenceResult: ...
