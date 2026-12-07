# Datasheet for ACES Taglish Starter Dataset (`taglish-code-switching-eval-v1.jsonl`)

Following the *Datasheets for Datasets* framework (Gebru et al., *Communications of the ACM*, 2021).

---

## 1. Motivation

- **Purpose:** Provide an open, inspectable starter sample demonstrating how [Rubric 09 (Taglish & Philippine Code-Switching)](rubrics/09-taglish-code-switching.md) and the [ACES Lens Method](METHOD.md) evaluate Philippine Tagalog–English code-switched AI outputs for communicative intent preservation, intra-word verb morphology, local payment/regulatory entity grounding, register appropriateness, and instruction-following constraints.
- **Creator:** ACES Intelligence ([acesintelligence.xyz](https://acesintelligence.xyz)), Manila, Philippines.
- **Intended Scope:** **Illustrative starter dataset (`illustrative_sample: true`)** for rubric adoption, schema integration, and scorer verification (`node scripts/score.mjs --strict`). With only 27 rows and 3 Decisive Detail Pairs, this starter file is a **small pilot sample**, not a statistically powered benchmark.

---

## 2. Composition

- **Instances:** 27 JSONL records in [`samples/taglish-code-switching-eval-v1.jsonl`](samples/taglish-code-switching-eval-v1.jsonl) (mirrored as [`taglish-eval-sample-v1.jsonl`](https://acesintelligence.xyz/datasets/taglish-eval-sample-v1.jsonl)).
- **Sub-structures:**
  - Prompt & context fields: `task_id`, `rubric_version` (`"v1.1"`), `illustrative_sample`, `domain`, `language_pair`, `user_utterance`, `reference_intent`, `detected_intent`, and `model_output`.
  - Defect & verdict labels: `intent_preserved` (`boolean`), `error_category` (`null` or string), `secondary_error_categories` (`string[]`), `reviewer_role`, and a structured `lens_receipt` object (`lens: "native_ear"`, `verdict`, `evidence_refs`, `evidence_status`, `decisive_detail`, optional `required_cues`, and optional `adjudication`).
  - **Decisive Detail Pairs:** Contains **3 contrastive pairs** (`ddp-taglish-001`, `ddp-taglish-002`, `ddp-taglish-003`; 6 rows total). Because $n = 3$ pairs yields wide Wilson 95% confidence intervals (reported automatically by `scripts/score.mjs`), publish sample-size counts and confidence intervals whenever reporting results on this subset.
- **No Audio Shipped:** All records are text-only JSONL rows; no audio recordings are distributed.
- **Synthetic / PII Status:** All prompts, customer scenarios, placeholder amounts, and `/model_output` responses were **synthetically constructed** by ACES Intelligence for illustrative rubric demonstration. The dataset contains **no real customer PII**, real order numbers, real payment account credentials, or private production logs.

---

## 3. Collection & Annotation Process

- **Single-Rater Starter Sample vs. Two-Evaluator Production Protocol:**
  - Each row in this starter release reflects a **single illustrative `reviewer_role` annotation** (`Native Taglish Linguistics Evaluator`, etc.) without second-rater raw scores attached.
  - Full client production evaluations at ACES Intelligence follow a **two-evaluator independent grading protocol** with Senior QA adjudication ([Rubric 04](rubrics/04-qa-disagreement-adjudication-checklist.md)) and chance-corrected agreement (Cohen's $\kappa$ / Krippendorff's $\alpha$; Artstein & Poesio, 2008).
- **Evidence Labeling Discipline:**
  - References pointing to shipped text outputs (`/model_output`) are marked `observed`.
  - References pointing to provided prompts or reference-intent labels (`/user_utterance`, `/reference_intent`) are marked `supplied`.
  - **Limitation:** Self-declared `evidence_status` labels check **Receipt Completeness** (structural discipline enforced by `scripts/score.mjs`), not independent ground truth without spot-checking.

---

## 4. Preprocessing, Uses, and Distribution

- **Schema Validation:** Every row validates cleanly against [`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json) under `npm test` (`node --test tests/*.test.mjs && node scripts/score.mjs --strict`).
- **Out-of-Scope Uses:** Do **not** cite pass rates computed solely on this 27-row starter sample as evidence of general Filipino/Taglish LLM capability; use full held-out benchmarks such as *Batayan* (Montalan et al., ACL 2025) and *FilBench* (EMNLP 2025) alongside large, multi-rater production ACES sets.
- **License & Distribution:** Released under the **MIT License** in [`github.com/J2wa/aces-eval-rubrics`](https://github.com/J2wa/aces-eval-rubrics) and [`acesintelligence.xyz/research/taglish-code-switching-eval`](https://acesintelligence.xyz/research/taglish-code-switching-eval).
