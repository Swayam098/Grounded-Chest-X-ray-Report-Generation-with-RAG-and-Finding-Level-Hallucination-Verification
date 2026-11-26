# Demo Script and Review Prep

## 8-minute demo (fresh `make dev && make seed`)
1. **Problem (30 s):** radiologist shortage; AI drafts can hallucinate (about 40% of sentences in strong models, RadFlag 2025).
2. **Login as doctor (20 s).** Show dashboard: workload, needs-attention list.
3. **Upload an X-ray (1 min):** drag and drop, watch live stages (preprocessing, retrieval, generation, verification).
4. **Review workspace (3 min):** heatmap toggle and opacity; click a finding; show three signals; reject a finding, restore another; open similar cases and compare; edit a sentence; autosave.
5. **Approve (45 s):** checklist, attestation, sign; report locks; export PDF.
6. **Versions and audit (45 s):** diff between v1 and approved; log in as admin; audit log shows every action.
7. **Model Insights (45 s):** ablation table (Baseline, + Retrieval, + Verifier, Full system).
8. **Close (15 s):** decision-support only; clinician always in control.

**Backup:** 2-minute screen recording; seeded data so nothing depends on the live model.

## Questions to expect
| Question | Short answer |
|---|---|
| Is this new? | Retrieval-augmented generation and hallucination detection exist separately. Our contribution is combining retrieval, generation and finding-level verification in one pipeline, plus a clinician workflow, with an ablation showing each part's effect. |
| Why not just use a big model? | Cost, privacy and trust: smaller grounded model plus verification, and evidence the doctor can inspect. |
| How do you measure hallucination? | Findings in the generated report (CheXbert) not present in the reference report's labels, plus a manual review sample. |
| What if the model is wrong? | Findings are flagged, evidence shown, clinician must approve; everything audited. |
| Why can admins not approve? | Clinical responsibility stays with doctors. |
| Data and privacy? | De-identified public datasets only; metadata stripped on upload; credentialed data handled under the DUA. |
| Limitations? | Single-institution data, automatic labels, frontal views only, not clinically validated. |
| What is next? | External validation, DICOM/PACS integration, clinician study. |

## Pre-review checklist
- [ ] Seed data loaded, both roles log in
- [ ] Mock and (if ready) real provider tested
- [ ] Ablation table filled and `placeholder: false`
- [ ] Screenshots in README
- [ ] Backup recording saved
- [ ] Names, register numbers and guide filled in on the title slide and README
