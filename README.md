# ACES Evaluation Rubrics & Sample Deliverables

**Human expertise, built into AI.**

Open-source evaluation rubrics, disagreement-adjudication checklists, and pipeline-ready sample JSONL schemas published by **[ACES Intelligence](https://acesintelligence.xyz)** — a Philippines-founded AI data annotation, model evaluation, and applied business AI company working globally.

---

## Why We Open-Source Our Rubrics

Most AI evaluation failures aren't caused by missing compute—they happen when vague guidelines flatten real domain distinctions into noisy 1–5 scores or majority-vote averages.

At ACES Intelligence, every dataset and evaluation pilot starts with explicit error taxonomies, legend/source grounding checks, and senior adjudication whenever two experienced reviewers disagree. We publish these starter rubrics so AI engineers, researchers, and QA leads can adopt or adapt them directly.

---

## Included Rubrics & Samples

| # | Modality / Discipline | Rubric Guide | Sample JSONL | Live Interactive Workbench |
| --- | --- | --- | --- | --- |
| **01** | **VLM & Financial Chart Grounding** | [`01-vlm-financial-chart-grounding.md`](rubrics/01-vlm-financial-chart-grounding.md) | [`vlm-chart-grounding.jsonl`](samples/vlm-chart-grounding.jsonl) | [acesintelligence.xyz/services/vlm-evaluation](https://acesintelligence.xyz/services/vlm-evaluation) |
| **02** | **Multilingual Speech MOS / CMOS & Code-Switching** | [`02-multilingual-speech-mos-cmos.md`](rubrics/02-multilingual-speech-mos-cmos.md) | [`speech-code-switching-mos.jsonl`](samples/speech-code-switching-mos.jsonl) | [acesintelligence.xyz/services/speech-ai-evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation) |
| **03** | **Egocentric Video & Robotics (VLA) Action Bounds** | [`03-egocentric-video-vla-action-bounds.md`](rubrics/03-egocentric-video-vla-action-bounds.md) | [`egocentric-vla-actions.jsonl`](samples/egocentric-vla-actions.jsonl) | [acesintelligence.xyz/pilots#video](https://acesintelligence.xyz/pilots#video) |
| **04** | **Human QA Disagreement & Context Adjudication** | [`04-qa-disagreement-adjudication-checklist.md`](rubrics/04-qa-disagreement-adjudication-checklist.md) | — | [news.acesintelligence.xyz](https://news.acesintelligence.xyz) |
| **05** | **Music Annotation & Listener Fit Pairs** | [ACES Listener Lens](rubrics/05-music-listener-lens.md) | [Worked track](samples/music-listener-lens.jsonl) · [Blank template](templates/music-listener-lens.json) | — |

---

## Test These Rubrics on Your Own Data (50-Sample Pilot)

Before committing to scale, ACES Intelligence delivers a **50-sample Proof Before Scale pilot within 3 business days**—including human-checked annotations or scores, written rationales, edge-case rubric revisions, and clean JSONL/COCO exports.

- **Main Site & Pilots:** [acesintelligence.xyz](https://acesintelligence.xyz) · [Interactive Pilot Samples](https://acesintelligence.xyz/pilots)
- **Research & Founder's Notes:** [news.acesintelligence.xyz](https://news.acesintelligence.xyz)
- **Business Systems & AI Agents:** [business.acesintelligence.xyz](https://business.acesintelligence.xyz) · [agents.acesintelligence.xyz](https://agents.acesintelligence.xyz)
- **Domain Specialist Careers:** [careers.acesintelligence.xyz](https://careers.acesintelligence.xyz)
- **Direct Pilot Scoping:** `partners@acesintelligence.xyz`

---

## License

MIT License — free to use, adapt, and cite in commercial or academic AI pipelines with attribution to ACES Intelligence.
