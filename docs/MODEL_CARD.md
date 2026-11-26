# Model Card

Fill in the measured values from `ml/results/ablation.json` when experiments finish.

## Model
Retrieve, generate, verify pipeline for chest X-ray reports (see `docs/ML_INTEGRATION.md`). Version string reported in the app (`mock-0.1` for the mock; `real-<date>-<hash>` for trained bundles).

## Intended use
Draft chest X-ray (frontal) reports for a **radiologist to review, edit and approve**, with per-finding evidence. Research and education demo.

## Out of scope
Autonomous diagnosis, unreviewed reports, paediatric patients, lateral-only views, other modalities, emergency triage, any real-patient clinical use without proper validation and regulatory approval.

## Data
Training and evaluation on IU X-ray (open) and MIMIC-CXR (credentialed, single hospital in Boston, 2011-2016). Labels are extracted automatically from reports (CheXbert / CheXpert labeler) and are noisy. See `docs/DATASETS.md`.

## Performance (to be filled)
| Config | BLEU-4 | ROUGE-L | CheXbert F1 | RadGraph F1 | Hallucination rate |
|---|---|---|---|---|---|
| Baseline | | | | | |
| + Retrieval | | | | | |
| + Verifier | | | | | |
| Full system | | | | | |

Verifier: precision and recall of flagged findings, calibration (ECE), per-signal ablation.

## Limitations
- Single-institution data; performance elsewhere is unknown.
- Automatic hallucination metric is an approximation based on automatic labels; a small manual review is the check.
- Generated text can copy retrieved reports; copying is measured and reported.
- Heatmaps show where the classifier looked, not proof a finding is correct.
- Rare findings, devices and unusual projections are weak spots.

## Fairness and safety
Report performance by available subgroups (sex, age band, view position). Low-confidence findings are flagged, never hidden. A clinician approves every report. Decision-support notice is always shown.

## Maintenance
Version every bundle; keep the exact config, data manifest hash and seeds with each result; re-run the ablation when the model or thresholds change.
