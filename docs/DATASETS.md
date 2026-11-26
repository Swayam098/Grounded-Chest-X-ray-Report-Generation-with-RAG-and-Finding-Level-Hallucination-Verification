# Datasets: what to download, where, and how to handle it

> **Read section 1 before downloading anything.** MIMIC-CXR is credentialed data with strict rules that also affect how you use AI coding tools.

## 1. Data-use rules (non-negotiable)

1. **MIMIC data is credentialed.** Each person who touches it must get their own PhysioNet credentialing and sign the data use agreement (DUA). **Teammates cannot share access or copy the data to each other.** Both of you apply separately.
2. **No third-party services.** PhysioNet states that its credentialed DUA prohibits sharing access to the data with third parties, including sending it through APIs or using it on online platforms, and its September 2025 notice says MIMIC data must not be stored or retained by third-party LLM services (zero data retention, no training on it, no human review) and that if a service's data handling cannot be verified, you should not use it. Source: PhysioNet news, "Use of MIMIC Data with Large Language Models and Online Services".
3. **What that means for Claude Code (and any AI coding tool):**
   - Claude Code reads file contents and sends them to a model API. **Never let it read MIMIC images, reports, labels or logs containing report text.**
   - Keep datasets **outside the repository** (for example `~/datasets/physionet/`) and point scripts at them with the `DATA_ROOT` environment variable. The repo's `.claude/settings.json` also denies reads of `data/**`.
   - Let Claude Code write code and tests against **tiny synthetic fixtures** (fake images and made-up report text). **You** run training and evaluation locally, and paste back **only aggregate numbers** (metrics, loss curves). Scrub any error output that may contain report text before pasting.
   - Do not log images or reports to cloud experiment trackers (W&B, etc.); log metrics only.
   - Treat Kaggle, Colab and similar platforms as **not allowed for MIMIC** unless PhysioNet or your guide confirms otherwise. Use them freely for the open datasets (IU X-ray, NIH ChestX-ray14). For MIMIC, use a college GPU machine or a cloud VM under your own account following PhysioNet's cloud-access guidance, and confirm the setup with your guide.
4. **Never commit data**, derived samples, or model outputs that contain report text. The seed/demo data and `sample_cases.json` use **IU X-ray and synthetic text only**.
5. Cite the datasets, and contribute your project code to a public repository if the DUA requires it (check the licence text).

## 2. Datasets at a glance

| Dataset | Use in this project | Contents | Access |
|---|---|---|---|
| **IU X-ray (Open-I)** | Prototype, demo seed, quick baselines | 7,470 chest X-ray images and 3,955 reports (frontal and lateral) | **Open** download |
| **MIMIC-CXR-JPG v2.1.0** | Main training and evaluation images and labels | 377,110 JPG images with structured labels (CheXpert and NegBio) | **Credentialed** (PhysioNet) |
| **MIMIC-CXR v2.1.0** | Free-text reports (needed for text generation) | Reports archive plus DICOMs; same 377,110 images, 227,835 studies | **Credentialed** (PhysioNet) |
| **NIH ChestX-ray14** | Classifier pretraining and external testing (no reports) | Chest X-rays with 14 disease labels | **Open** |
| **CheXpert Plus** (optional) | External validation, extra reports and RadGraph annotations | Chest X-rays, reports, demographics, labels | Registration with Stanford AIMI |

MIMIC-CXR-JPG contains the images and labels; **the report text is in MIMIC-CXR** (`mimic-cxr-reports.tar.gz`). You need both projects for report generation.

## 3. IU X-ray (start here, no waiting)

- **Source:** National Library of Medicine Open-i, Indiana University chest X-ray collection: https://openi.nlm.nih.gov/ (search "Indiana chest X-ray collection", download images and reports).
- **Paper to cite:** Demner-Fushman et al., "Preparing a collection of radiology examinations for distribution and retrieval", JAMIA, 2016.
- **Splits:** there is no official split. Use the widely used split from the R2Gen repository (https://github.com/zhjohnchan/R2Gen) for comparability with published numbers, or a random patient-wise 7:1:2 split.
- **Caveat:** outpatient PA studies only, small, easy; good for building the pipeline, not enough for final claims.
- **Use:** Prototype every module here first. Demo images for the app come from here.

## 4. MIMIC-CXR (main dataset)

### 4.1 Get credentialed (start today, it takes days)
1. Create a PhysioNet account with your institutional email: https://physionet.org/
2. Complete the required human-subjects research training (CITI, "Data or Specimens Only Research" course; follow the exact instructions on PhysioNet's credentialing page) and upload the completion report.
3. Submit the credentialing application. Students must give a **supervisor (your guide) as reference**; approval can take several business days.
4. After approval, open each project page and **sign the data use agreement**:
   - MIMIC-CXR-JPG: https://physionet.org/content/mimic-cxr-jpg/2.1.0/ (DOI 10.13026/jsn5-t979)
   - MIMIC-CXR: https://physionet.org/content/mimic-cxr/2.1.0/ (DOI 10.13026/4jqj-jw95)
5. Both teammates repeat steps 1 to 4 individually.

### 4.2 Download
The full dataset is very large (check the current size on the PhysioNet page). Use a **subset** for development:
- Always download the small metadata files first: the metadata CSV, the official **split** CSV, the CheXpert and NegBio label CSVs, and `mimic-cxr-reports.tar.gz`.
- Images are organised as `files/p10 ... p19/pXXXXXXXX/sXXXXXXXX/<image>.jpg`. For prototyping, download one top-level folder (for example `p10`) with `wget -r -N -c -np --user <your-username> --ask-password <folder URL>` (PhysioNet's standard command). Scale up when the pipeline works.
- Prefer **frontal views (PA/AP)** for the first version; filter with the metadata CSV (`ViewPosition`).
- PhysioNet also offers cloud access (Google Cloud, AWS) for credentialed users; follow its instructions if you train in the cloud.

### 4.3 Splits and leakage
- Use the **official MIMIC-CXR split file** (train / validate / test). Splits are by patient.
- Never retrieve similar cases from validation or test data, and never retrieve a case from the **same patient** as the query. Build the retrieval index from the **training split only**.
- If you use pretrained classifiers (for example torchxrayvision), check which datasets they were trained on and avoid evaluating on data they saw. Prefer weights not trained on MIMIC-CXR for MIMIC evaluation, or fine-tune your own.

## 5. NIH ChestX-ray14 (optional, open)
Public chest X-ray set with 14 disease labels but no reports. Download from the NIH Clinical Center release (https://nihcc.app.box.com/v/ChestXray-NIHCC). Use it for classifier pretraining and as an external test for the verifier's classifier. Its labels are text-mined and noisy; say so in your report.

## 6. CheXpert Plus (optional)
Adds reports, demographics and RadGraph annotations to CheXpert images. Register and accept the terms on the Stanford AIMI datasets page (linked from https://github.com/Stanford-AIMI/chexpert-plus). Useful for external validation; skip it if time is short.

## 7. Evaluation and helper resources

| Resource | Needed for | Where |
|---|---|---|
| **CheXbert labeler** and checkpoint | Extracting findings from generated reports; clinical-efficacy F1; the finding extractor in verification | Official repo `stanfordmlgroup/CheXbert` on GitHub (checkpoint link in its README) |
| **RadGraph** | RadGraph F1 metric | `pip install radgraph`; models may require PhysioNet access (RadGraph dataset on PhysioNet) |
| **RadCliQ / report metrics** | Clinical report-quality metrics | Code from the Patterns 2023 paper (Yu et al.); follow its repository instructions |
| **BiomedCLIP** | Image embeddings for retrieval | Hugging Face `microsoft/BiomedCLIP-PubMedBERT_256-224-vit_b-16` (via `open_clip`) |
| **torchxrayvision** | Pretrained chest X-ray classifiers, lung segmentation | `pip install torchxrayvision` (check each weight's training data) |
| **CvT2DistilGPT2** | Baseline report generator | GitHub `aehrc/cvt2distilgpt2` |
| **R2Gen** | IU X-ray split, baseline code, metrics wrappers | GitHub `zhjohnchan/R2Gen` |

Verify licences and terms on each page before use; some model weights are research-only.

## 8. Local layout (outside the repo)
```
$DATA_ROOT/
├── iu_xray/               # images, reports, split.json
├── mimic-cxr-jpg/         # metadata, split, labels, files/p10/...
├── mimic-cxr-reports/     # extracted report text
├── nih-cxr14/             # optional
├── processed/             # manifests (parquet/csv), resized caches
└── indexes/               # FAISS indexes (derived from training data, treat as restricted)
$MODEL_ROOT/               # checkpoints and bundles (weights are not data, but never commit)
```
Derived artefacts from MIMIC (caches, embeddings, FAISS indexes that store report text) are **still restricted**: do not publish or share them.

## 9. Checklist
- [ ] Both teammates: PhysioNet account, CITI training, credentialing submitted
- [ ] IU X-ray downloaded and split recorded in a manifest
- [ ] DUAs signed on MIMIC-CXR and MIMIC-CXR-JPG project pages
- [ ] `DATA_ROOT` set outside the repo; `.claude/settings.json` deny rules in place
- [ ] Metadata, split, label CSVs and reports archive downloaded; `p10` image subset downloaded
- [ ] CheXbert checkpoint and RadGraph installed and tested on **synthetic** text
- [ ] Guide confirmed where MIMIC training will run
