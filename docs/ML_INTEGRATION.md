# ML Integration

All inference goes through `ModelProvider`. The app ships with a **mock provider** so the dashboard and backend are complete and demo-able without a GPU. The research model (retrieve, generate, verify) plugs in behind the same interface.

## 1. Contract (`app/ml/base.py`)

```python
from typing import Callable, Protocol
from pydantic import BaseModel

Stage = str  # preprocessing | retrieval | generation | verification | finalizing

class InferenceRequest(BaseModel):
    study_id: str
    image_path: str                # local path to the clean PNG
    patient_age: int | None = None
    patient_sex: str | None = None
    clinical_note: str | None = None

class FindingResult(BaseModel):
    label: str                     # from vocabulary.py
    laterality: str                # left | right | bilateral | none
    sentence_text: str
    status: str                    # supported | uncertain | removed
    confidence: float              # 0..1 combined score
    classifier_prob: float
    case_agreement: float
    localization_score: float
    heatmap_png: bytes | None      # RGBA PNG, same size as the image
    bbox: tuple[float, float, float, float] | None   # x, y, w, h normalised

class SimilarCaseResult(BaseModel):
    source_case_id: str
    similarity: float
    report_text: str
    thumbnail_png: bytes | None
    findings_summary: list[str]

class InferenceResult(BaseModel):
    model_version: str
    findings: list[FindingResult]
    impression: str
    similar_cases: list[SimilarCaseResult]

class ModelProvider(Protocol):
    name: str
    def infer(self, req: InferenceRequest,
              on_progress: Callable[[Stage, int], None]) -> InferenceResult: ...
```

Rules: `infer` is synchronous and runs only in the worker; it calls `on_progress(stage, percent)` at each stage; it must not touch the database or HTTP.

## 2. Mock provider (`mock_provider.py`)
Deterministic: seeded by the image sha256 so the same image always gives the same output.
- Picks 3-7 findings from the vocabulary with plausible laterality and sentence text; assigns statuses roughly 60% `supported`, 25% `uncertain`, 15% `removed`, with consistent score ranges (see section 4).
- Heatmap: Gaussian blob at the bbox, rendered as a semi-transparent RGBA PNG.
- Similar cases: picks 3 entries from `app/ml/sample_cases.json` (bundled, public-domain or synthetic text and thumbnails).
- Simulates latency (about 2 s total) and reports progress per stage. Optional `MOCK_FAIL_RATE` env var for testing failures.
- `model_version = "mock-0.1"`.

## 3. Real provider (`real_provider.py`, backed by `ml/`)
Wraps the research pipeline:

| Stage | Research module |
|---|---|
| preprocessing | resize and normalise |
| retrieval | image-embedding index (FAISS), top-k similar cases and reports |
| generation | LoRA-tuned vision-language model, grounded with retrieved reports |
| verification | classifier probability, Grad-CAM localisation, retrieved-case agreement per finding |

Weights and the index are loaded once per worker process from `MODEL_PATH` and `INDEX_PATH`. The provider is selected by `MODEL_PROVIDER=real`.

## 4. Verification fusion (defaults, tuned in the research phase)
Per finding:
```
confidence = 0.50 * classifier_prob + 0.25 * case_agreement + 0.25 * localization_score
supported  if confidence >= 0.70 and at least two signals >= 0.50
uncertain  if confidence >= 0.40 (or confidence >= 0.70 with fewer than two signals >= 0.50)
removed    otherwise
```
Weights and thresholds come from `VERIFY_THRESHOLDS` so they can be tuned on the validation set without code changes. The UI always shows the three signals, not only the combined score.

## 5. Finding vocabulary (`vocabulary.py`)
The 14 CheXpert labels: No Finding, Enlarged Cardiomediastinum, Cardiomegaly, Lung Opacity, Lung Lesion, Edema, Consolidation, Pneumonia, Atelectasis, Pneumothorax, Pleural Effusion, Pleural Other, Fracture, Support Devices. Each has a display name and a colour-neutral icon key for the UI.

## 6. Research results for the dashboard
`ml/results/ablation.json` is produced by the evaluation scripts and read by `/analytics/model-insights`:
```json
{
  "dataset": "MIMIC-CXR (test)",
  "rows": [
    { "config": "Baseline", "bleu4": 0.0, "rouge_l": 0.0, "chexbert_f1": 0.0, "radgraph_f1": 0.0, "hallucination_rate": 0.0 },
    { "config": "+ Retrieval", "...": 0.0 },
    { "config": "+ Verifier", "...": 0.0 },
    { "config": "Full system", "...": 0.0 }
  ]
}
```
Zeros are placeholders until the experiments finish; the page shows a "preliminary results" badge while `placeholder: true`.

## 7. Swapping providers
Change `MODEL_PROVIDER` and restart the worker. API and UI must not change. If the real provider fails to load, the worker exits with a clear error and does not fall back silently.
