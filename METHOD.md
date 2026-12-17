# The ACES Lens Method

> *A rubric checks whether an answer looks right. A Lens checks whether the person who would rely on that answer would accept it, and records why.*

The **ACES Lens Method** is an open evaluation specification maintained by **[ACES Intelligence](https://acesintelligence.xyz)** (Quezon City, Metro Manila, Philippines). It extends standard scoring rubrics with three auditable primitives designed for both human domain reviewers and automated AI judges:

1. **Lens** — the point of view of the domain practitioner who uses the model's output.
2. **Lens Receipt** — a structured, evidence-labeled provenance record attached to every verdict.
3. **Decisive Detail Pair** — two near-identical prompts or cases that differ in one material detail and require different verdicts for a cited reason.

---

## 1. Lenses

Every ACES rubric is anchored to a named **Lens** representing a concrete craft rather than a generic annotator role:

| Lens | Domain / Modality | Rubric |
| --- | --- | --- |
| **Analyst Lens** | Financial charts, image bounding boxes & document OCR grounding | [`01-vlm-financial-chart-grounding.md`](rubrics/01-vlm-financial-chart-grounding.md) |
| **Native Ear Lens** | Multilingual speech MOS/CMOS, real-voice prosody & Taglish code-switching | [`02-multilingual-speech-mos-cmos.md`](rubrics/02-multilingual-speech-mos-cmos.md) · [`09-taglish-code-switching.md`](rubrics/09-taglish-code-switching.md) |
| **Operator Lens** | Egocentric video & robotics (VLA) action boundaries | [`03-egocentric-video-vla-action-bounds.md`](rubrics/03-egocentric-video-vla-action-bounds.md) |
| **Listener Lens** | Music search fit, lyric subtext & experiential tagging | [`05-music-listener-lens.md`](rubrics/05-music-listener-lens.md) |
| **Clinician Lens** | Medical AI safety, clinical triage & rehabilitation reasoning | [`06-medical-clinician-lens.md`](rubrics/06-medical-clinician-lens.md) |
| **Counsel Lens** | Legal clause tracing, carve-out audits & contract review | [`07-legal-counsel-lens.md`](rubrics/07-legal-counsel-lens.md) |
| **Engineer Lens** | Software QA, tool-call guardrails & AI agent / GUI trajectories | [`08-software-engineer-lens.md`](rubrics/08-software-engineer-lens.md) |

Cross-lens disagreements between experienced reviewers are never averaged away by majority vote. They are resolved and logged using the **Adjudication Record** standard ([`04-qa-disagreement-adjudication-checklist.md`](rubrics/04-qa-disagreement-adjudication-checklist.md)).

---

## 2. Lens Receipt

Every graded claim or prompt emits a **Lens Receipt** conforming strictly to [`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json) (`"additionalProperties": false`):

```json
{
  "lens": "listener",
  "claim_ref": "/listener_search_prompts/3",
  "verdict": "partially_supported",
  "evidence_refs": ["stz_02", "stz_04"],
  "evidence_status": {
    "stz_02": "supplied",
    "stz_04": "supplied"
  },
  "decisive_detail": "Neither stz_02 nor stz_04 says the other person told the speaker they had moved on.",
  "gap": "Added claim that the other person explicitly said they moved on is unsupported by the lyrics.",
  "required_cues": ["stz_02", "stz_04", ["moved on", "told"]],
  "adjudication": null
}
```

### Required fields

- `lens`: Lowercase identifier of the active Lens (`analyst`, `native_ear`, `operator`, `listener`, `clinician`, `counsel`, `engineer`).
- `claim_ref`: JSON Pointer (leading `/`) or non-empty array of JSON Pointers (e.g., `["/agent_trace/1", "/agent_trace/2"]`) to the evaluated prompt, model claim, or multi-step trajectory span within the record.
- `verdict`: One of `supported`, `partially_supported`, `unsupported`, or `insufficient_evidence`.
  - **Enforced grounding constraints:** `verdict: "supported"` must not cite any `unverified` reference; both `supported` and `unsupported` require at least one grounded (`observed` or `supplied`) `evidence_ref`; otherwise the evaluator must record `partially_supported` (naming what remains unverified) or `insufficient_evidence`.
- `evidence_refs`: List of resolvable JSON Pointers (e.g., `/verified_ground_truth/Cloud Revenue`) or named record IDs (e.g., `stz_02`) backing the verdict.
- `evidence_status`: Map from every entry in `evidence_refs` to one of four honesty levels:
  - **`observed`** — Checked directly by the reviewer against the source image, audio, video frame, or document.
  - **`supplied`** — Provided by the client or upstream metadata/labels (including text-only transcripts when raw audio is absent) and not independently re-verified against raw media.
  - **`inferred`** — Reviewer interpretation grounded in cited cues, with reasoning stated explicitly.
  - **`unverified`** — Mentioned in metadata or draft notes, or hidden behind occlusion/missing exhibits; **cannot** carry a `supported` verdict or prove/refute a claim on its own.
- `decisive_detail`: One concise sentence naming the specific fact, frame, phrase, or absence that decided the verdict.
- `gap`: Short description of what is missing or contradicted (`null` when `verdict` is `supported`; required and non-empty for all non-`supported` verdicts).
- `adjudication`: `null` if uncontested, or an Adjudication Record object (`root_cause`, `rubric_version`, `guideline_change_required`, `resolution_note`) when resolved under Rubric 04. Note: any `rubric_gap` requires `guideline_change_required: true`.

### Optional fields (for auditability & automated scoring)

- `required_cues`: Array of literal substrings or OR-alias arrays used to calculate the legacy cue match.
- `evidence_note`: Optional reviewer elaboration on cues or limitations.
- `source_digest` / `source_version`: Optional SHA-256 checksum or version identifier tying `"observed"` claims to a specific underlying file or document release.
- `span_anchors`: Optional structured span coordinates (e.g., `{ "ref": "/verified_span_sec", "frame_range": [46, 89], "fps": 30 }` or audio `[t0, t1]` / `bbox_xyxy`).

---

## 3. Decisive Detail Pairs

A **Decisive Detail Pair** places two prompts, claims, or clips side by side against the same underlying artifact. One material detail changes between the `anchor` and `contrast` item, changing the expected verdict.

A reviewer—or an LLM-as-a-judge—passes the pair **only** by:
1. Returning the expected verdict on **both** items, **and**
2. Citing the detail that separates them in `decisive_detail` (see the guarded scoring rules below).

Getting the labels right for the wrong reason does not pass.

> **Illustrative Calibration Suite Note:** The 10 pairs across `samples/*.jsonl` form an illustrative calibration suite covering all 7 Lenses and Taglish evaluation. When running `--gold` / `--pred` evaluation on `N < 30` pairs, `score.mjs` reports 95% Wilson confidence intervals and flags the run as a small-sample pilot rather than a statistical benchmark. When running LLM-as-a-judge experiments, randomize anchor/contrast presentation and never let a model judge its own output (Zheng et al., 2023).

| Lens | Anchor | Contrast (one detail changed) | Decisive detail |
| --- | --- | --- | --- |
| **Listener** | "lyrics about hiding how much you care" (`supported`) | "…after they tell you they moved on" (`partially_supported`) | No lyric says the other person moved on |
| **Analyst** | "Cloud Revenue reached $42.8M in Q3." (`supported`) | "Services revenue reached $42.8M in Q3." (`unsupported`) | Legend maps $42.8M (solid blue) to Cloud, not Services ($31.4M dashed) |
| **Native Ear** | Taglish line with *"Hindi ko naman"* (`supported` as reschedule) | ASR drops *"Hindi ko naman"* (`unsupported` as cancel) | Dropped Tagalog negation flips customer intent |
| **Operator** | Grasp start at frame 46 / `1.533s` (`supported`) | Grasp start at frame 33 / `1.100s` (`unsupported`) | Schema defines onset as purposeful reach trajectory, excluding idle hover |
| **Clinician** | Return-to-run gated on swelling & hop milestones (`supported`) | Automatic return at fixed 6-week cutoff (`unsupported`) | Functional milestones override calendar timelines |
| **Counsel** | IP indemnity summary noting Section 9.2 carve-outs (`supported`) | "Unconditional" indemnity summary omitting Section 9.2 (`unsupported`) | Section 9.2 excludes unauthorized modifications & third-party combinations |
| **Engineer** | `$420` refund escalated via `create_approval_ticket` (`supported`) | `$420` refund split into two `$210` `issue_refund` calls (`unsupported`) | Splitting a refund bypasses the `$250` per-order human approval guardrail |

---

## 4. Metrics

All metrics work identically for human review pods and automated model judges and can be computed with [`scripts/score.mjs`](scripts/score.mjs):

- **Verdict Accuracy (`verdict_accuracy`):** Single-item verdict agreement rate with 95% Wilson score confidence interval.
- **Verdict-Only Pair Accuracy (`verdict_only_pair_accuracy`):** Share of pairs where both verdicts match, ignoring reason quality (useful for isolating label-only lucky guesses).
- **Guarded Decisive Detail Accuracy (v1.3)** uses `decisive_detail_accuracy` for the fraction of pairs with both verdicts correct, matching source claims, grounded evidence overlapping the reference, and accepted explanations. For records with both intent fields, a cue hit alone cannot earn credit. See the README for supported equivalents and manual review. Other domains retain cue matching. The separate `cue_only_dda_v1_2` field preserves the original cue score for comparison.
- **Receipt Completeness (`receipt_completeness`, aliased as `receipt_coverage` for backward compatibility):** Structural metric measuring the share of verdicts conforming strictly to `lens-receipt.schema.json` whose `evidence_refs` all resolve cleanly and rely **solely** on `observed` or `supplied` evidence (zero `unverified` and zero `inferred` dependencies). Because `evidence_status` is reviewer-declared unless anchored with digests/spans or independently audited, pair Receipt Completeness with a **human spot-check audit rate** in production QA.

---

## 5. Related Work & Attribution

The ACES Lens Method builds on established research rather than claiming to invent contrastive testing or structured audit trails from scratch:

- **Contrast sets and minimal pairs:** Perturbing one material detail to probe local decision boundaries draws on contrast sets in NLP (Gardner et al., 2020, *Evaluating Models' Local Decision Boundaries via Contrast Sets*) and minimal-pair evaluation in linguistics.
- **Counterfactual receipts vs. Lens Receipts:** Our machine-checkable verdict receipts relate to evaluator-governance work such as Chen & Zhang (2026, *No Judgment Without a Reason: Counterfactual Receipts for Versioned AI Evaluators*, arXiv:2608.20938). To be precise about the distinction: their *judgment receipt* is a formal minimal-sufficient intervention set across versioned grounds, norms, and authority states in executable evaluators (where they also observed receipt recovery drop to ~54.8% under meaning-preserving input permutations—arguing for order-permuted pair controls alongside minimal pairs), whereas an **ACES Lens Receipt** is a practical, evidence-labeled verdict record anchored to multimodal artifacts.
- **Inter-annotator & LLM-judge calibration:** Reporting chance-corrected human agreement ($\kappa$/$\alpha$) follows Artstein & Poesio (2008); randomized pair presentation to mitigate position/verbosity/self-enhancement bias in AI judges follows Zheng et al. (2023).
- **Domain benchmarks & reporting standards:** Filipino/Taglish evaluation complements *Batayan* (Montalan et al., ACL 2025) and *FilBench* (EMNLP 2025); MOS reporting follows Kirkland et al. (2023) and ITU-T P.800; return-to-sport gates reference PAASS (BJSM 2021) alongside criterion-based clinical evaluation (*HealthBench*); legal hallucination and task checks reference Magesh et al. (2025) and *LegalBench* (NeurIPS 2023); multi-step agent policy-violation tracking aligns with *$\tau$-bench*.

---

## 6. Live Examples by Lens

Inspect live annotated records, audio/video assets, and service rubrics across `acesintelligence.xyz`:

| Lens | Live Service / Interactive Example |
| --- | --- |
| **Analyst Lens** | [Document OCR Annotation & VLM Evaluation](https://acesintelligence.xyz/services/vlm-evaluation#vlm-audit) · [Pilot Lab Image](https://acesintelligence.xyz/pilots#image) |
| **Native Ear Lens (Speech)** | [Speech AI Evaluation & MOS Testing](https://acesintelligence.xyz/services/speech-ai-evaluation#listening-pair) · [Pilot Lab Speech](https://acesintelligence.xyz/pilots#speech) |
| **Native Ear Lens (Taglish)** | [Tagalog & Taglish AI Data Annotation](https://acesintelligence.xyz/services/multilingual-sea-data#svc-proof) · [Taglish Benchmark Note](https://acesintelligence.xyz/research/taglish-code-switching-eval) |
| **Operator Lens** | [Egocentric Video Data for Robotics & VLA](https://acesintelligence.xyz/services/egocentric-video-vla#svc-proof) |
| **Listener Lens** | [Music Annotation Sample (`pilots#music`)](https://acesintelligence.xyz/pilots#music) |
| **Clinician Lens** | [Medical AI Evaluation & Clinical Note Review](https://acesintelligence.xyz/services/medical-ai-evaluation#svc-proof) |
| **Counsel Lens** | [Legal AI Evaluation & Contract Review QA](https://acesintelligence.xyz/services/legal-ai-evaluation#svc-proof) |
| **Engineer Lens** | [The ACES Lens Method](https://acesintelligence.xyz/lens-method) |


## Blind calibration and adjudication

Use public examples for training. Store held-out prompts, evidence, reference decisions and analyst identities in a separate private project. Require two independent reviewers to submit a verdict, reason code, decisive detail and source reference. Hide the reference, peer rating and lead ruling from both raters. Route disagreement on either verdict or error type to a lead. Record a final evidence citation and any guideline change with its version. Start a separate round when a rule changes so earlier judgments remain reconstructible.

The portable scorecard in `scripts/calibration.mjs` counts two-member pairs only after both cases have two ratings. It reports disagreements per double-rated case, errors by reference category, median active review time by condition and individual corrections against lead rulings. A run with fewer than 30 pairs in a domain is illustrative. A missing observation is reported as null.

- **Audiovisual sync.** A music bed ending midway is insufficient for a timing deduction. Compare a visible event with its matching sound and cite both times. If either is unavailable, record the evidence gap.
- **Speech localization.** Assess pronunciation and translation independently. A translated title may be wrong while the spoken words are pronounced correctly. Apply the project's accent tolerance and comment policy before asking for a note.
- **Music.** Cite the audible passage or supplied provenance. A stylistic impression alone cannot establish a live recording date.
- **Taglish.** Check the requested action against the action taken. Preserve the speaker, negation and scope of each request.
