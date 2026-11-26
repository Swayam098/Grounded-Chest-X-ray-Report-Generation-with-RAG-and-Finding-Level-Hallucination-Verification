# Model Training Plan (ml/)

Goal: the **retrieve, generate, verify** pipeline behind the product, trained and evaluated so the real `ModelProvider` can replace the mock. Read `docs/DATASETS.md` first, especially the data-use rules.

## 1. Working rules for this track
- Code is written and tested with **synthetic fixtures**; real data is touched only by you, locally, via `DATA_ROOT`.
- Everything is config-driven (YAML), seeded and reproducible; each run writes `config.yaml`, `metrics.json`, git hash and data manifest hash to `ml/runs/<id>/` (gitignored).
- Build everything on **IU X-ray first** (small, open), then scale to **MIMIC-CXR**.
- One change at a time; every claim in the paper comes from an ablation row.

## 2. Repository layout
```
ml/
├── README.md
├── configs/                 # iu_baseline.yaml, mimic_classifier.yaml, generator_lora.yaml, retrieval.yaml, verify.yaml
├── src/cxrml/
│   ├── data/                # datasets.py, manifests.py, splits.py, labels.py, transforms.py
│   ├── models/              # classifier.py, retriever.py, generator.py, gradcam.py, lungmask.py
│   ├── verify/              # extract.py (sentence to finding), signals.py, fuse.py, thresholds.py
│   ├── train/               # train_classifier.py, train_generator.py
│   ├── eval/                # nlg_metrics.py, ce_metrics.py, hallucination.py, ablation.py
│   └── export/              # bundle.py (weights + index + config + version for RealProvider)
├── scripts/                 # prepare_iu.py, prepare_mimic.py, build_index.py, run_ablation.py
├── tests/                   # fast unit tests on synthetic fixtures
└── results/ablation.json    # read by the API (/analytics/model-insights)
```

## 3. Pipeline and what to train

| Stage | Model | Training | Backlog |
|---|---|---|---|
| A. Baseline generator | CvT2DistilGPT2 (warm-started encoder-decoder) as the reference baseline | Train or fine-tune on IU X-ray, then MIMIC subset | PB-02 |
| B. Classifier (evidence signal 1) | DenseNet-121 or ViT-B, 14 CheXpert labels, multi-label | Fine-tune on MIMIC-CXR-JPG labels (start from pretrained weights) | PB-03 |
| C. Localisation (signal 3) | Grad-CAM on the classifier, scored against a lung mask and laterality | No training (uses B and a pretrained lung segmenter) | PB-04 |
| D. Retriever | BiomedCLIP image embeddings + FAISS over training images | Optional: fine-tune projection; first version is zero-shot | PB-06 |
| E. Grounded generator | Stage A model or a small VLM with LoRA, conditioned on top-k retrieved reports | LoRA fine-tune with retrieved context in the input | PB-07 |
| F. Finding extractor | CheXbert on each generated sentence | None (pretrained) | PB-05 |
| G. Fusion and thresholds | Weighted score and rules from `docs/ML_INTEGRATION.md` section 4 | Tune weights and thresholds on the **validation** split | PB-05, PB-08 |

### 3.1 Track choice for the generator (pick one, document the decision)
- **Track 1 (safest):** extend CvT2DistilGPT2. Small, trains on one GPU, strong published baseline, easy to add retrieved text to the decoder input.
- **Track 2 (more modern):** LoRA or QLoRA fine-tune of a small open vision-language model (for example a 2-3B general VLM, or a medical one such as LLaVA-Med) on image to report. Needs more GPU memory; check each model's licence and size before committing.
If time or GPU is short, **Track 1 is enough** for a complete, honest paper: the contribution is retrieval grounding plus verification, not the biggest generator.

## 4. Step-by-step

### Step 1: Data preparation (weeks 1-2, parallel with credentialing)
1. `prepare_iu.py`: parse reports (findings and impression), pair with frontal images, write a manifest (`study_id`, `patient_id`, `image_path`, `report`, `split`).
2. `prepare_mimic.py` (after access): merge metadata, official split, CheXpert/NegBio labels and reports; keep frontal views; write manifest for the downloaded subset.
3. Text cleaning: lowercase, strip de-identification placeholders consistently, normalise whitespace; keep sentence boundaries (needed for finding-level verification).
4. Unit tests on synthetic fixtures for every function.

### Step 2: Baseline (weeks 3-4)
Train Stage A on IU X-ray, reproduce a sensible number, then run on the MIMIC subset. Record BLEU, ROUGE-L, METEOR, CheXbert F1, RadGraph F1 via `eval/`. This row is "Baseline" in the ablation.

### Step 3: Classifier and evaluation scripts (weeks 5-6)
- Stage B: multi-label BCE; handle CheXpert uncertain labels (-1) with a documented policy (for example U-Ones for some classes, U-Zeros for others, or mask); AMP; early stopping on validation AUROC.
- Starting recipe (tune): AdamW, lr 1e-4, batch 64, 224 px, 5-10 epochs, cosine schedule, light augmentation (no flips for laterality-sensitive labels).
- Metrics: per-class AUROC and the mean; calibration (ECE) because `classifier_prob` is shown to doctors; apply temperature scaling on validation.

### Step 4: Localisation and verification (weeks 7-8)
- `gradcam.py` (use `pytorch-grad-cam`) per predicted class; `lungmask.py` (pretrained segmenter) to compute `localization_score` = share of Grad-CAM mass inside the expected lung region (and on the correct side for lateralised findings).
- `extract.py`: split generated text into sentences; map each to labels with CheXbert; keep negated findings out of "positive" claims.
- `fuse.py`: implement the fusion formula and statuses; thresholds from config.

### Step 5: Retrieval (weeks 9-10)
- `build_index.py`: BiomedCLIP embeddings of **training** images, FAISS index (cosine). Keep an id to report map.
- Rules: exclude the query's own patient; train split only; k = 3 default.
- `case_agreement(finding)` = fraction of retrieved cases whose CheXbert labels include that finding (weighted by similarity).
- Check retrieval quality alone: label overlap at k (do retrieved cases share the query's labels?).

### Step 6: Grounded generation (weeks 11-12)
Add the retrieved reports to the generator input (prompt or cross-attention input), retrain or fine-tune with LoRA, and compare against the baseline. Watch for **copying**: measure n-gram overlap with retrieved reports and report it.

### Step 7: Ablation, tuning and error analysis (weeks 13-14)
- Run the four configurations: Baseline, + Retrieval, + Verifier, Full system, same test split, same seeds (report mean and std over at least 3 seeds where compute allows).
- Tune fusion weights and thresholds **on validation only**, then freeze before touching test.
- Hallucination rate (automatic approximation): percentage of positive findings in the generated report (via CheXbert) that are absent from the reference report's labels. Complement with a small manual review (50-100 reports) using a rubric: false finding, missed finding, wrong side, wrong severity.
- Verifier quality: precision and recall of flagging truly unsupported findings; show the effect of each signal (drop one signal at a time).
- Write `ml/results/ablation.json` (schema in `docs/ML_INTEGRATION.md` section 6) with `placeholder: false`.

### Step 8: Export (week 14+)
`export/bundle.py` creates a versioned bundle: classifier weights, generator weights/adapters, FAISS index, label vocabulary, fusion config, `model_version`. `RealProvider` loads this bundle (see `docs/ML_INTEGRATION.md`). Restricted data in the index (report text) stays in the bundle and is **not** committed or published; the public demo can ship a bundle built from IU X-ray only.

## 5. Compute plan
| Need | Option |
|---|---|
| Prototyping on IU X-ray | Free notebook GPUs (open data only) or a laptop with a small GPU |
| MIMIC training | College GPU server, or a cloud VM in your own account (follow PhysioNet cloud guidance); confirm with guide |
| Memory tricks | Mixed precision, gradient accumulation, gradient checkpointing, 4-bit loading for LoRA, 224-320 px images, train on a subset first |
| Experiment tracking | MLflow or W&B in **metrics-only** mode (no images or text) |

## 6. Risks and fallbacks
| Risk | Fallback |
|---|---|
| MIMIC access delayed | Finish all modules on IU X-ray; scale later |
| GPU too small for Track 2 | Use Track 1 |
| Retrieval does not help | Report it honestly; the verifier on top of the baseline is still a complete contribution |
| Verifier thresholds overfit | Tune on validation, freeze, report test once |
| Metrics tooling breaks | Pin versions; keep a tiny synthetic test for each metric |

## 7. Deliverables for the paper and the review
Ablation table; verifier precision/recall with per-signal drop; calibration plot; 10 qualitative examples (from **IU X-ray** only, since MIMIC examples may not be shown publicly without checking the DUA); error analysis; limitations; the `ml/results/ablation.json` shown on the Model Insights page.

## 8. Definition of done (ML task)
Config-driven script, seeded, unit tests on synthetic fixtures, run folder with metrics and manifest hash, result recorded in the ablation table, doc updated.
