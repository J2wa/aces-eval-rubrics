# Changelog

All notable changes to the **ACES Lens Method** (`aces-eval-rubrics`) are documented in this file.

## [1.3.0] - 2026-12-18

- Share portable receipt validation and batch checks with Workbench.
- Separate schema validity, resolved pointers, structural coverage and guarded scoring.
- Preserve the legacy cue metric and add intent checks, contradiction flags and reviewer decisions.

## [1.2.0] - 2026-12-07

### Added
- **Zero-dependency runtime schema enforcement** in `scripts/score.mjs`: every receipt in audit mode and `--gold`/`--pred` benchmark mode is validated against `schemas/lens-receipt.schema.json` (enforcing required fields and `additionalProperties: false`).
- **Cue-verified DDA & split benchmark reporting**: added `required_cues` to Decisive Detail Pairs and split benchmark scoring into **Verdict-Only Pair Accuracy** vs. **Cue-Verified DDA**, plus **Wilson 95% confidence intervals** (`wilsonInterval`) and explicit `small_sample_pilot` flagging when $n < 30$ pairs.
- **Schema provenance fields**: added optional `required_cues`, `evidence_note`, `source_digest`, `source_version`, and `span_anchors` to `schemas/lens-receipt.schema.json`, and updated `claim_ref` to accept either a single JSON Pointer string or a non-empty array of JSON Pointers (`["/agent_trace/1", "/agent_trace/2"]`).
- **Test & repository infrastructure**: added `tests/score.test.mjs` covering schema invariants, grounding gates, Receipt Completeness, Rubric 04 `rubric_gap` checks, multi-pointer `claim_ref`, and generic-detail DDA adversarial cases; added `.github/workflows/ci.yml`, `DATA_CARD.md`, and `CITATION.cff`.

### Changed
- **Receipt Completeness terminology**: renamed the primary structural coverage metric to **Receipt Completeness** (requiring both zero `unverified` and zero `inferred` references in `evidence_status`), retaining `receipt_coverage` as a JSON alias for backward compatibility.
- **Strict invariant enforcement**: enforced `METHOD.md` grounding rules (`supported` cannot carry `unverified` references; `supported` and `unsupported` require at least one `observed` or `supplied` reference), Rubric 04 `rubric_gap -> guideline_change_required: true`, and populated `errors` in `--gold`/`--pred` mode so `--strict` fails cleanly on invalid predictions.
- **Rubrics 01–09 & Samples**:
  - Updated *Batayan* citation to its verified ACL 2025 title, authors, and pages (`10.18653/v1/2025.acl-long.1509`); clarified distinction between formal counterfactual receipts (Chen & Zhang, arXiv:2608.20938) and ACES Lens Verdict Records; added Artstein & Poesio (2008), Zheng et al. (2023), ITU-T P.800 CCR vs. 5-point CMOS, Kirkland et al. (2023), EPIC-KITCHENS-100, PAASS (BJSM 2021) / JOSPT CPG, HealthBench, Magesh et al. (2025), LegalBench, $\tau$-bench, FilBench (EMNLP 2025), LinCE, GLUECoS, and Gebru et al. (Datasheets for Datasets).
  - Resolved sample contradictions across all 8 JSONL deliverables (standardized `rubric_version` and `illustrative_sample: true`, corrected `vlm-chart-grounding.jsonl` minimal contrast and `table_row_misalignment`, documented 30 fps frame indices and occluded state in `egocentric-vla-actions.jsonl`, fixed Music `claim_ref` / `partially_supported` / `unsupported` / `insufficient_evidence` examples, added `jurisdiction` and missing-schedule case in `legal-counsel-lens.jsonl`, fixed per-order refund and array `claim_ref` in `software-engineer-lens.jsonl`, and added `intent_preserved`, `secondary_error_categories`, `supplied` relabeling, and `guideline_change_required: true` on `taglish-019`).

## [1.1.0] - 2026-12-06

### Added
- Expanded Lenses (Rubrics 05–09) and sample JSONL deliverables with Decisive Detail Pairs and `score.mjs` scorer script.

## [1.0.0] - 2026-12-05

### Added
- Initial release of ACES Lens Method (`METHOD.md`), Rubrics 01–04, and `lens-receipt.schema.json`.
