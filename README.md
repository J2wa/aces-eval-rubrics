# ACES Lens Method — Open Evaluation Rubrics & Sample Deliverables

**Human expertise, built into AI.**

> *A rubric checks whether an answer looks right. A Lens checks whether the person who would rely on that answer would accept it, and records why.*

Open-source evaluation Lenses, **Lens Receipts**, **Decisive Detail Pairs**, and illustrative JSONL sample deliverables published by **[ACES Intelligence](https://acesintelligence.xyz)** (Quezon City, Metro Manila, Philippines), working globally.

---

## Why the ACES Lens Method Exists

Basic MOS scales, bounding-box rules, and pairwise preference checklists are already widely available. Publishing another generic checklist does not solve the real evaluation failure mode: **verdicts that look plausible on the surface while missing the single domain detail that changes the answer**.

The **[ACES Lens Method](METHOD.md)** turns standard rubrics into auditable evidence records using three primitives:

1. **Lens** — the concrete point of view of the practitioner who relies on the output (Analyst, Native Ear, Operator, Listener, Clinician, Counsel, and Engineer Lenses).
2. **Lens Receipt** ([`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json)) — an evidence-linked record attached to every verdict with resolvable JSON Pointers or IDs (`evidence_refs`), honesty labels (`observed`, `supplied`, `inferred`, `unverified`), a one-line `decisive_detail`, and an explicit `gap`.
3. **Decisive Detail Pair** — two near-identical prompts or cases that differ in one material detail and require different verdicts. A reviewer—or an LLM-as-a-judge—passes only by getting **both verdicts right and satisfying the required separating cues in `decisive_detail`**.

Both human pods and automated AI judges can be scored with [`scripts/score.mjs`](scripts/score.mjs):
- **Verdict-Only Pair Accuracy vs. Guarded Decisive Detail Accuracy (DDA):** Separates lucky label-only guesses from evaluations that identify the separating detail (reported with 95% Wilson confidence intervals; `N < 30` pairs are flagged as an illustrative calibration suite rather than a statistical benchmark).
- **Receipt Completeness (Structural Coverage):** Share of receipts validating strictly against `lens-receipt.schema.json` whose `evidence_refs` all resolve cleanly and rely **solely** on `observed` or `supplied` evidence (zero `unverified` or `inferred` dependencies).

---

## Reviewing intent explanations in v1.3

Use the published examples in [Workbench](https://workbench.acesintelligence.xyz/lens?example=taglish) or audit a local batch with `npm test`. To compare reviewer output, run the following command.

```sh
node scripts/score.mjs --gold gold.jsonl --pred candidate.jsonl --strict --json
```

The report retains the historical cue score under `cue_only_dda_v1_2`. Read the `reasoning` array for requested and detected actions, cues and decision status. For records with both intent fields, the scorer accepts the reference explanation and narrowly defined English or Filipino equivalents for the parcel cancellation case. It flags recognized contradictions and holds unfamiliar wording for language QA. Other domains retain cue matching. This is a deterministic check with limited coverage.

To confirm a paraphrase, a trusted reviewer copies the corresponding `key`, `reference` and `detail` from the report into a separate JSONL file, adds `"approved": true` and their `reviewer` ID, then reruns the command with `--reviews approved.jsonl`. Keep the approvals under reviewer control, separate from model submissions. The CLI rejects stale or duplicate approvals. Approval cannot override a recognized contradiction, incorrect verdict or changed evidence. Pending items receive no pair credit. The strict exit code covers data validation errors. Inspect `review_required` and `contradictions` separately before release.

## Included Lenses, Schemas & Samples

| # | Lens | Modality / Discipline | Rubric Guide | Illustrative Sample JSONL | Live Workbench |
| --- | --- | --- | --- | --- | --- |
| **01** | **Analyst Lens** | VLM, Image Bounding Boxes, Financial Charts & Document OCR | [`01-vlm-financial-chart-grounding.md`](rubrics/01-vlm-financial-chart-grounding.md) | [`vlm-chart-grounding.jsonl`](samples/vlm-chart-grounding.jsonl) | [VLM & OCR](https://acesintelligence.xyz/services/vlm-evaluation) |
| **02** | **Native Ear Lens** | Multilingual Speech MOS/CMOS, Real-Voice Prosody & Code-Switching | [`02-multilingual-speech-mos-cmos.md`](rubrics/02-multilingual-speech-mos-cmos.md) | [`speech-code-switching-mos.jsonl`](samples/speech-code-switching-mos.jsonl) | [Speech Evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation) |
| **03** | **Operator Lens** | Egocentric Video & Robotics (VLA) Action Bounds | [`03-egocentric-video-vla-action-bounds.md`](rubrics/03-egocentric-video-vla-action-bounds.md) | [`egocentric-vla-actions.jsonl`](samples/egocentric-vla-actions.jsonl) | [Egocentric Video](https://acesintelligence.xyz/services/egocentric-video-vla) |
| **04** | **Adjudication Record** | Cross-Lens Human QA Disagreement Standard | [`04-qa-disagreement-adjudication-checklist.md`](rubrics/04-qa-disagreement-adjudication-checklist.md) | Included in `egocentric-vla-actions.jsonl` & `taglish-code-switching-eval-v1.jsonl` | [ACES About](https://acesintelligence.xyz/about) |
| **05** | **Listener Lens** | Music Annotation & Decisive Detail Pairs | [`05-music-listener-lens.md`](rubrics/05-music-listener-lens.md) | [Worked track](samples/music-listener-lens.jsonl) · [Blank template](templates/music-listener-lens.json) | [Pilot Lab](https://acesintelligence.xyz/pilots#music) |
| **06** | **Clinician Lens** | Medical AI Safety, Clinical Triage & Rehab Reasoning | [`06-medical-clinician-lens.md`](rubrics/06-medical-clinician-lens.md) | [`medical-clinician-lens.jsonl`](samples/medical-clinician-lens.jsonl) | [Medical AI](https://acesintelligence.xyz/services/medical-ai-evaluation) |
| **07** | **Counsel Lens** | Legal Clause Verification & Contract Carve-Out Audits | [`07-legal-counsel-lens.md`](rubrics/07-legal-counsel-lens.md) | [`legal-counsel-lens.jsonl`](samples/legal-counsel-lens.jsonl) | [Legal AI](https://acesintelligence.xyz/services/legal-ai-evaluation) |
| **08** | **Engineer Lens** | Software QA, Tool-Call Guardrails & AI Agent / GUI Trajectories | [`08-software-engineer-lens.md`](rubrics/08-software-engineer-lens.md) | [`software-engineer-lens.jsonl`](samples/software-engineer-lens.jsonl) | [Lens Method](https://acesintelligence.xyz/lens-method) |
| **09** | **Native Ear · Taglish** | Taglish & Filipino Code-Switching Evaluation (27-row starter sample · [`DATA_CARD.md`](DATA_CARD.md)) | [`09-taglish-code-switching.md`](rubrics/09-taglish-code-switching.md) | [`taglish-code-switching-eval-v1.jsonl`](samples/taglish-code-switching-eval-v1.jsonl) | [Taglish Note](https://acesintelligence.xyz/research/taglish-code-switching-eval) · [Multilingual Data](https://acesintelligence.xyz/services/multilingual-sea-data) |

**Specification, Schema & Data Card:** [`METHOD.md`](METHOD.md) · [`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json) · [`DATA_CARD.md`](DATA_CARD.md)

---

## Run Tests & Scorer Locally (Zero Dependencies)

Requires Node.js 18+:

```bash
# Run unit tests for score.mjs AND audit all sample JSONL files in strict mode
npm test

# Emit machine-readable JSON audit metrics (Receipt Completeness & Decisive Detail Pairs)
node scripts/score.mjs --json

# Score a human reviewer or LLM-judge prediction JSONL against gold for Verdict-Only vs. Guarded DDA
node scripts/score.mjs --strict --gold samples/vlm-chart-grounding.jsonl --pred path/to/predictions.jsonl
```

---

## Related Research & Attribution

We build openly on established evaluation research rather than claiming to invent contrastive testing or structured audit trails:
- **Contrast sets & minimal pairs:** Probing local decision boundaries by changing a single material detail follows contrast sets in NLP ([Gardner et al., 2020](https://aclanthology.org/2020.findings-emnlp.117)) and minimal-pair evaluation in linguistics.
- **Counterfactual receipts vs. Lens Receipts:** Formal counterfactual receipts for versioned AI evaluators are developed in [Chen & Zhang (2026, *No Judgment Without a Reason: Counterfactual Receipts for Versioned AI Evaluators*, arXiv:2608.20938)](https://arxiv.org/abs/2608.20938); their *judgment receipt* is an executable minimal-sufficient intervention set across versioned grounds, norms, and authority states, whereas an **ACES Lens Receipt** is an evidence-labeled verdict record anchored to multimodal artifacts.
- **Filipino & Taglish NLP benchmarking:** Our Taglish code-switching rubric ([Rubric 09](rubrics/09-taglish-code-switching.md)) complements *[Batayan: A Filipino NLP benchmark for evaluating Large Language Models](https://aclanthology.org/2025.acl-long.1509)* (Montalan et al., ACL 2025, pp. 31239–31273; [arXiv:2502.14911](https://arxiv.org/abs/2502.14911)) and *[FilBench](https://aclanthology.org/2025.emnlp-main.127/)* (EMNLP 2025).

See [`METHOD.md`](METHOD.md) for full definitions, clinical/legal/speech/agent citations, and design scope.

---

## Citing ACES Lenses & Studies

If you use these evaluation rubrics, sample datasets, or the `score.mjs` harness in your benchmarks, papers, or internal QA docs, please cite:
- **Taglish Evaluation Note & 27-Row Starter Sample:** [`acesintelligence.xyz/research/taglish-code-switching-eval`](https://acesintelligence.xyz/research/taglish-code-switching-eval) (with [`rubrics/09-taglish-code-switching.md`](rubrics/09-taglish-code-switching.md) and [`DATA_CARD.md`](DATA_CARD.md))
- **ACES Lens Method Overview:** [`acesintelligence.xyz/lens-method`](https://acesintelligence.xyz/lens-method) and [`CITATION.cff`](CITATION.cff)

---

## Test the Lens Method on Your Own Data (50-Sample Pilot)

Once inputs and rubric are accepted, ACES Intelligence commits to delivering a **50-sample Proof Before Scale pilot within 3 business days**—including domain-specialist verdicts, Lens Receipts, Decisive Detail Pairs, edge-case rubric revisions, and clean JSONL/COCO exports.

- **Main Site & Pilots:** [acesintelligence.xyz](https://acesintelligence.xyz) · [Interactive Pilot Samples](https://acesintelligence.xyz/pilots)
- **Benchmarks & Technical Research:** [acesintelligence.xyz/research](https://acesintelligence.xyz/research)
- **Company News & Launches:** [news.acesintelligence.xyz](https://news.acesintelligence.xyz)
- **Business Systems & AI Agents:** [business.acesintelligence.xyz](https://business.acesintelligence.xyz) · [agents.acesintelligence.xyz](https://agents.acesintelligence.xyz)
- **Domain Specialist Careers:** [careers.acesintelligence.xyz](https://careers.acesintelligence.xyz)
- **Direct Pilot Scoping:** `partners@acesintelligence.xyz`

---

## License

MIT License — free to use, adapt, and cite in commercial or academic AI pipelines with attribution to ACES Intelligence. See [`CITATION.cff`](CITATION.cff).

### Private calibration report

Import `scorecard(cases)` from `scripts/calibration.mjs` to calculate domain-level QA statistics. Each case supplies domain, optional pairId, gold, votes and an optional ruling. Votes contain verdict, errorType, seconds and guided. Never commit private cases here. See METHOD.md for denominators.

The optional `pilotMetrics(events)` function accepts a normalized analytics export. Use one service code and opaque visitor ID per event. Map confirmed form successes to pilot_request_submitted with submission_id and positive numeric volume. Map opens, comparisons and evidence interactions to lens_sample_open, lens_compare and lens_evidence_open. A request click alone does not count as a submission. Keep the observation window and visitor ID scheme consistent across properties.
