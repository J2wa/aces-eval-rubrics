# ACES Lens Method — Open Evaluation Rubrics & Sample Deliverables

**Human expertise, built into AI.**

> *A rubric checks whether an answer looks right. A Lens checks whether the person who would rely on that answer would accept it, and records why.*

Open-source evaluation Lenses, **Lens Receipts**, **Decisive Detail Pairs**, and pipeline-ready sample JSONL datasets published by **[ACES Intelligence](https://acesintelligence.xyz)** — a Philippines-founded AI data annotation, model evaluation, and applied business AI company working globally.

---

## Why the ACES Lens Method Exists

Basic MOS scales, bounding-box rules, and pairwise preference checklists are already widely available. Publishing another generic checklist does not solve the real evaluation failure mode: **verdicts that look plausible on the surface while missing the single domain detail that changes the answer**.

The **[ACES Lens Method](METHOD.md)** turns standard rubrics into auditable evidence records using three primitives:

1. **Lens** — the concrete point of view of the practitioner who relies on the output (Analyst, Native Ear, Operator, Listener, Clinician, Counsel, and Engineer Lenses).
2. **Lens Receipt** ([`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json)) — an evidence-linked record attached to every verdict with resolvable JSON Pointers or IDs (`evidence_refs`), honesty labels (`observed`, `supplied`, `inferred`, `unverified`), a one-line `decisive_detail`, and an explicit `gap`.
3. **Decisive Detail Pair** — two near-identical prompts or cases that differ in one material detail and require different verdicts. A reviewer—or an LLM-as-a-judge—passes only by getting **both verdicts right and citing the detail that separates them**.

Both human pods and automated AI judges can be measured with two open metrics via [`scripts/score.mjs`](scripts/score.mjs):
- **Decisive Detail Accuracy (DDA):** Share of Decisive Detail Pairs passed on both verdict and cited reason.
- **Receipt Coverage:** Share of verdicts whose evidence references resolve cleanly and rely solely on `observed` or `supplied` evidence (surfacing any `unverified` assumptions instead of hiding them).

---

## Included Lenses, Schemas & Samples

| # | Lens | Modality / Discipline | Rubric Guide | Sample JSONL | Live Workbench |
| --- | --- | --- | --- | --- | --- |
| **01** | **Analyst Lens** | VLM, Image Bounding Boxes, Financial Charts & Document OCR | [`01-vlm-financial-chart-grounding.md`](rubrics/01-vlm-financial-chart-grounding.md) | [`vlm-chart-grounding.jsonl`](samples/vlm-chart-grounding.jsonl) | [VLM & OCR](https://acesintelligence.xyz/services/vlm-evaluation) |
| **02** | **Native Ear Lens** | Multilingual Speech MOS/CMOS, Real-Voice Prosody & Code-Switching | [`02-multilingual-speech-mos-cmos.md`](rubrics/02-multilingual-speech-mos-cmos.md) | [`speech-code-switching-mos.jsonl`](samples/speech-code-switching-mos.jsonl) | [Speech Evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation) |
| **03** | **Operator Lens** | Egocentric Video & Robotics (VLA) Action Bounds | [`03-egocentric-video-vla-action-bounds.md`](rubrics/03-egocentric-video-vla-action-bounds.md) | [`egocentric-vla-actions.jsonl`](samples/egocentric-vla-actions.jsonl) | [Egocentric Video](https://acesintelligence.xyz/services/egocentric-video-vla) |
| **04** | **Adjudication Record** | Cross-Lens Human QA Disagreement Standard | [`04-qa-disagreement-adjudication-checklist.md`](rubrics/04-qa-disagreement-adjudication-checklist.md) | Included in `egocentric-vla-actions.jsonl` | [ACES News](https://news.acesintelligence.xyz) |
| **05** | **Listener Lens** | Music Annotation & Decisive Detail Pairs | [`05-music-listener-lens.md`](rubrics/05-music-listener-lens.md) | [Worked track](samples/music-listener-lens.jsonl) · [Blank template](templates/music-listener-lens.json) | [Pilot Lab](https://acesintelligence.xyz/pilots#music) |
| **06** | **Clinician Lens** | Medical AI Safety, Clinical Triage & Rehab Reasoning | [`06-medical-clinician-lens.md`](rubrics/06-medical-clinician-lens.md) | [`medical-clinician-lens.jsonl`](samples/medical-clinician-lens.jsonl) | [Medical AI](https://acesintelligence.xyz/services/medical-ai-evaluation) |
| **07** | **Counsel Lens** | Legal Clause Verification & Contract Carve-Out Audits | [`07-legal-counsel-lens.md`](rubrics/07-legal-counsel-lens.md) | [`legal-counsel-lens.jsonl`](samples/legal-counsel-lens.jsonl) | [Legal AI](https://acesintelligence.xyz/services/legal-ai-evaluation) |
| **08** | **Engineer Lens** | Software QA, Tool-Call Guardrails & AI Agent / GUI Trajectories | [`08-software-engineer-lens.md`](rubrics/08-software-engineer-lens.md) | [`software-engineer-lens.jsonl`](samples/software-engineer-lens.jsonl) | [Lens Method](https://acesintelligence.xyz/lens-method) |
| **09** | **Native Ear · Taglish** | Taglish & Filipino Code-Switching Evaluation (27-row open sample) | [`09-taglish-code-switching.md`](rubrics/09-taglish-code-switching.md) | [`taglish-code-switching-eval-v1.jsonl`](samples/taglish-code-switching-eval-v1.jsonl) | [Taglish Benchmark](https://acesintelligence.xyz/research/taglish-code-switching-eval) |

**Specification & Schema:** [`METHOD.md`](METHOD.md) · [`schemas/lens-receipt.schema.json`](schemas/lens-receipt.schema.json)

---

## Run the Scorer Locally (Zero Dependencies)

Requires Node.js 18+:

```bash
# Audit all sample JSONL files for schema validity, pointer resolution, Receipt Coverage & Decisive Detail Pairs
npm test

# Emit machine-readable JSON metrics
node scripts/score.mjs --json

# Score a human reviewer or LLM-judge prediction JSONL against a gold JSONL for DDA
node scripts/score.mjs --gold samples/vlm-chart-grounding.jsonl --pred path/to/predictions.jsonl
```

---

## Related Research & Attribution

We build openly on established evaluation research rather than claiming to invent contrastive testing or structured audit trails:
- **Contrast sets & minimal pairs:** Probing local decision boundaries by changing a single material detail follows contrast sets in NLP (Gardner et al., 2020) and minimal-pair evaluation in linguistics.
- **Counterfactual & evaluator receipts:** Machine-checkable provenance records for evaluators relate to recent evaluator-governance research such as Chen & Zhang (2026, *No Judgment Without a Reason: Counterfactual Receipts for Versioned AI Evaluators*, arXiv:2608.20938).
- **Filipino LLM benchmarking:** Our Taglish code-switching rubric ([Rubric 09](rubrics/09-taglish-code-switching.md)) complements the Filipino NLP benchmark **[Batayan](https://arxiv.org/html/2502.14911v2)** (*arXiv:2502.14911*) with pragmatic code-switching evaluation pairs.

See [`METHOD.md`](METHOD.md) for full definitions and design scope.

---

## Test the Lens Method on Your Own Data (50-Sample Pilot)

Before committing to scale, ACES Intelligence delivers a **50-sample Proof Before Scale pilot within 3 business days**—including domain-specialist verdicts, Lens Receipts, Decisive Detail Pairs, edge-case rubric revisions, and clean JSONL/COCO exports.

- **Main Site & Pilots:** [acesintelligence.xyz](https://acesintelligence.xyz) · [Interactive Pilot Samples](https://acesintelligence.xyz/pilots)
- **Benchmarks & Technical Research:** [acesintelligence.xyz/research](https://acesintelligence.xyz/research)
- **Company News & Launches:** [news.acesintelligence.xyz](https://news.acesintelligence.xyz)
- **Business Systems & AI Agents:** [business.acesintelligence.xyz](https://business.acesintelligence.xyz) · [agents.acesintelligence.xyz](https://agents.acesintelligence.xyz)
- **Domain Specialist Careers:** [careers.acesintelligence.xyz](https://careers.acesintelligence.xyz)
- **Direct Pilot Scoping:** `partners@acesintelligence.xyz`

---

## License

MIT License — free to use, adapt, and cite in commercial or academic AI pipelines with attribution to ACES Intelligence.
