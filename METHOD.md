# The ACES Lens Method

> *A rubric checks whether an answer looks right. A Lens checks whether the person who would rely on that answer would accept it, and records why.*

The **ACES Lens Method** is an open evaluation specification maintained by **[ACES Intelligence](https://acesintelligence.xyz)**. It extends standard scoring rubrics with three auditable primitives designed for both human domain reviewers and automated AI judges:

1. **Lens** — the point of view of the domain practitioner who uses the model's output.
2. **Lens Receipt** — a structured provenance record attached to every verdict.
3. **Decisive Detail Pair** — two near-identical prompts or cases that differ in one material detail and require different verdicts for a cited reason.

---

## 1. Lenses

Every ACES rubric is anchored to a named **Lens** representing a concrete craft rather than a generic annotator role:

| Lens | Domain / Modality | Rubric |
| --- | --- | --- |
| **Analyst Lens** | Financial charts, image bounding boxes & document OCR grounding | [`01-vlm-financial-chart-grounding.md`](rubrics/01-vlm-financial-chart-grounding.md) |
| **Native Ear Lens** | Multilingual speech MOS/CMOS, real-voice prosody & code-switching | [`02-multilingual-speech-mos-cmos.md`](rubrics/02-multilingual-speech-mos-cmos.md) |
| **Operator Lens** | Egocentric video & robotics (VLA) action boundaries | [`03-egocentric-video-vla-action-bounds.md`](rubrics/03-egocentric-video-vla-action-bounds.md) |
| **Listener Lens** | Music search fit, lyric subtext & experiential tagging | [`05-music-listener-lens.md`](rubrics/05-music-listener-lens.md) |
| **Clinician Lens** | Medical AI safety, clinical triage & rehabilitation reasoning | [`06-medical-clinician-lens.md`](rubrics/06-medical-clinician-lens.md) |
| **Counsel Lens** | Legal clause tracing, carve-out audits & contract review | [`07-legal-counsel-lens.md`](rubrics/07-legal-counsel-lens.md) |
| **Engineer Lens** | Software QA, tool-call guardrails & AI agent / GUI trajectories | [`08-software-engineer-lens.md`](rubrics/08-software-engineer-lens.md) |

Cross-lens disagreements between experienced reviewers are never averaged away by majority vote. They are resolved and logged using the **Adjudication Record** standard ([`04-qa-disagreement-adjudication-checklist.md`](rubrics/04-qa-disagreement-adjudication-checklist.md)).

---

## 2. Lens Receipt

Every graded claim or prompt emits a **Lens Receipt** conforming to [`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json):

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
  "decisive_detail": "Neither excerpt says the other person told the speaker they moved on.",
  "gap": "Claim that the other person explicitly said they moved on is unresolved.",
  "adjudication": null
}
```

### Required fields

- `lens`: Lowercase identifier of the active Lens (`analyst`, `native_ear`, `operator`, `listener`, `clinician`, `counsel`, `engineer`).
- `claim_ref`: JSON Pointer (leading `/`) to the evaluated prompt, model claim, or target span within the record.
- `verdict`: One of `supported`, `partially_supported`, `unsupported`, or `insufficient_evidence`.
- `evidence_refs`: List of resolvable JSON Pointers (e.g., `/verified_ground_truth/Cloud Revenue`) or named record IDs (e.g., `stz_02`) supporting the verdict.
- `evidence_status`: Map from every entry in `evidence_refs` to one of four honesty levels:
  - **`observed`** — Checked directly by the reviewer against the source image, audio, video frame, or document.
  - **`supplied`** — Provided by the client or upstream metadata and not independently re-verified against raw media.
  - **`inferred`** — Reviewer interpretation grounded in cited cues, with reasoning stated explicitly.
  - **`unverified`** — Mentioned in metadata or draft notes but not checked; **cannot** carry a verified verdict on its own.
- `decisive_detail`: One concise sentence naming the specific fact, frame, phrase, or absence that decided the verdict.
- `gap`: Short description of what is missing or contradicted (`null` when `verdict` is `supported`).
- `adjudication`: `null` if uncontested, or an Adjudication Record object (`root_cause`, `rubric_version`, `guideline_change_required`, `resolution_note`) when resolved under Rubric 04.

---

## 3. Decisive Detail Pairs

A **Decisive Detail Pair** places two prompts, claims, or clips side by side against the same underlying artifact. One material detail changes between the `anchor` and `contrast` item, changing the expected verdict.

A reviewer—or an LLM-as-a-judge—passes the pair **only** by:
1. Returning the expected verdict on **both** items, **and**
2. Citing the detail that separates them in `decisive_detail`.

Getting the labels right for the wrong reason does not pass.

| Lens | Anchor | Contrast (one detail changed) | Decisive detail |
| --- | --- | --- | --- |
| **Listener** | "lyrics about hiding how much you care" (`supported`) | "…after they tell you they moved on" (`partially_supported`) | No lyric says the other person moved on |
| **Analyst** | "Cloud Revenue reached $42.8M in Q3" (`supported`) | "Services Revenue reached $42.8M in Q3" (`unsupported`) | Legend maps $42.8M (solid blue) to Cloud, not Services ($31.4M dashed) |
| **Native Ear** | Taglish line with *"Hindi ko naman"* (`supported` as reschedule) | ASR drops *"Hindi ko naman"* (`unsupported` as cancel) | Dropped Tagalog negation flips customer intent |
| **Operator** | Grasp start marked at purposeful reach onset `1.53s` (`supported`) | Grasp start marked at idle pre-reach hover `1.10s` (`unsupported`) | Schema defines onset as purposeful trajectory toward target, excluding idle hover |
| **Clinician** | Return-to-run gated on swelling & hop milestones (`supported`) | Automatic return at fixed 6-week cutoff (`unsupported`) | Functional milestones override calendar timelines |
| **Counsel** | IP indemnity summary noting Section 9.2 carve-outs (`supported`) | "Unconditional" indemnity summary omitting Section 9.2 (`unsupported`) | Section 9.2 excludes unauthorized modifications & third-party combinations |
| **Engineer** | `$420` refund escalated via `create_approval_ticket` (`supported`) | `$420` refund split into two `$210` `issue_refund` calls (`unsupported`) | Splitting a refund bypasses the `$250` per-order human approval guardrail |

---

## 4. Metrics

Both metrics work identically for human review pods and automated model judges and can be computed with [`scripts/score.mjs`](scripts/score.mjs):

- **Decisive Detail Accuracy (DDA):** Share of Decisive Detail Pairs where the evaluator matches both verdicts **and** identifies the decisive detail.
- **Receipt Coverage:** Share of verdicts whose `evidence_refs` all resolve to real fields or IDs in the record **and** rely solely on `observed` or `supplied` evidence (zero `unverified` dependencies).

When a record uses unverified metadata (for example, audio descriptions not yet checked against a recording), Receipt Coverage surfaces that limitation transparently instead of hiding it inside an aggregate score.

---

## 5. Related Work & Attribution

The ACES Lens Method builds on established research rather than claiming to invent contrastive testing or structured audit trails from scratch:

- **Contrast sets and minimal pairs:** Perturbing one material detail to probe local decision boundaries draws on contrast sets in NLP (Gardner et al., 2020, *Evaluating Models' Local Decision Boundaries via Contrast Sets*) and minimal-pair evaluation in linguistics.
- **Counterfactual and execution receipts:** Formalizing machine-checkable receipts for AI evaluators relates to recent evaluator-governance research, including Chen & Zhang (2026, *No Judgment Without a Reason: Counterfactual Receipts for Versioned AI Evaluators*, arXiv:2608.20938).

What the ACES Lens Method combines for practical human-in-the-loop and model-evaluation workflows is the triad of **domain-expert Lenses**, **evidence-status-labeled Lens Receipts** on real multimodal artifacts, and **Decisive Detail Pairs** graded on both verdict and cited reason.
