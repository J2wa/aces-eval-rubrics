# ACES Adjudication Record — Cross-Lens Disagreement Standard (Rubric 04)

**Scope:** Applies across all ACES Lenses · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([news.acesintelligence.xyz](https://news.acesintelligence.xyz))  
**Origin:** Distilled from auditing 10,000+ rows of multimodal human evaluation at ACES Intelligence.

---

## 1. Why Majority Vote Hides the Real Signal

When two careless reviewers disagree, one of them misread the instruction. When two **experienced, calibrated Lens reviewers** disagree, they have usually found an edge case the instructions never accounted for. Averaging them away with 2-of-3 majority vote throws away the highest-value signal in your dataset.

Under the ACES Lens Method, every resolved disagreement is preserved inside the `adjudication` object of the row's **Lens Receipt** instead of silently overwriting the reviewer's rationale.

## 2. The Five-Step Adjudication Checklist

Before asking any evaluator to change a score—especially when an automated LLM-as-a-judge flags a row—a Senior QA Lead verifies five questions:

1. **Read the evaluator’s actual comment in context (not just keywords).**
   - *Real ACES example:* On a video evaluation batch, an evaluator noted that the background music stopped halfway through the clip. An AI first-pass QA script saw a timing phrase and flagged a **synchronization** deduction. Reading the comment in context showed the reviewer was describing **music duration**, not an audio–video mismatch.
   - *Rubric fix:* Sync deductions now require explicit evidence of a mismatch between audio and an on-screen visual event.
2. **Classify the root cause of divergence (`adjudication.root_cause`):**
   - `reviewer_error` — Clear miss against an unambiguous rule.
   - `rubric_gap` — Valid distinction not yet defined in guidelines (requires a v2 rubric update).
   - `source_ambiguity` — Genuine ambiguity in the prompt, audio, or occluded media.
3. **Never penalize a reviewer for a `rubric_gap`.**
   - Update the golden calibration set, notify the entire pod, and deliver the guideline revision note alongside the client batch.
4. **Attach a structured `adjudication` record to the Lens Receipt.**
   - Populate `root_cause`, `rubric_version`, `guideline_change_required`, and `resolution_note` so model teams know *why* a verdict changed and whether the rubric evolved.
5. **Use AI for first-pass triage—use humans for final fairness.**
   - Automated checks save hours surfacing candidate disagreements across 10,000 rows; human judgment decides whether a flag is actually fair.

## 3. Adjudication Record Format (Inside `lens_receipt.adjudication`)

```json
{
  "root_cause": "rubric_gap",
  "rubric_version": "v1.2",
  "guideline_change_required": true,
  "resolution_note": "Reviewer described background music stopping mid-clip (duration), not an A/V sync offset. Clarified rubric rule to require an explicit visual-event mismatch for sync deductions."
}
```
