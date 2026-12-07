# Rubric 01 — VLM Financial Chart & Visual Grounding Evaluation

**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/vlm-evaluation](https://acesintelligence.xyz/services/vlm-evaluation))  
**Sample deliverable:** [`../samples/vlm-chart-grounding.jsonl`](../samples/vlm-chart-grounding.jsonl)

---

## 1. Core Principle: Verify Grounding Before Fluency

Vision-Language Models (VLMs) frequently extract an exact numeric value from a chart or PDF table while silently attaching it to the **wrong legend series, wrong axis, or wrong period**. Reviewers must verify visual provenance before grading prose quality.

## 2. Three-Pass Review Protocol

1. **Legend & Axis Verification**
   - Trace every quoted value back to its visual encoding (line color, dash style, bar group, left vs. right Y-axis, and unit multiplier such as `$M` vs `$K` vs `%`).
2. **Error Taxonomy Tagging**
   - `series_misattribution` — Value exists in chart, assigned to wrong legend row or category.
   - `axis_scale_mismatch` — Read right-hand secondary axis against left-hand scale (or vice versa).
   - `ocr_digit_hallucination` — Digit or decimal misread from dense/low-res text.
   - `occluded_fabrication` — Model guessed a label or value that is visually obscured (`unknown_occluded` required instead).
   - `unsupported_inference` — Extrapolated a trend or percentage not computable from shown data.
3. **Senior Adjudication & Grounded Rewrite**
   - When a failure is flagged, reviewers write a concise, trace-backed correction citing the exact series, coordinate/period, and recalculated figure.

## 3. Scoring Anchors (1–5 Visual Faithfulness)

| Score | Standard |
| --- | --- |
| **5** | Every numeric value, series mapping, unit, and comparative claim matches the source visual. |
| **4** | All core facts and series mappings are accurate; minor non-material formatting ambiguity. |
| **3** | Partially grounded; contains an imprecise approximation or missing unit that could mislead. |
| **2** | Major grounding error (e.g., `series_misattribution` or wrong period) inside fluent prose. |
| **1** | Fabricated values, inverted trend, or unsafe hallucination unsupported by the image. |
