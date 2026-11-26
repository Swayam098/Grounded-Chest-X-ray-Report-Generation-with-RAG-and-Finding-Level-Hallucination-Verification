# ml/

Research code for the retrieve, generate, verify pipeline. See `docs/DATASETS.md` (data rules) and `docs/MODEL_TRAINING.md` (plan).

- Datasets live **outside the repo** under `$DATA_ROOT`; never commit data, indexes or weights.
- Write and test code on **synthetic fixtures**. Real data is processed only by you, locally.
- Results for the dashboard go to `results/ablation.json`.
