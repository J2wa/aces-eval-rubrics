# ACES Analyst Lens — VLM Financial Chart & Visual Grounding (Rubric 01)

**Lens:** `analyst` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/vlm-evaluation](https://acesintelligence.xyz/services/vlm-evaluation))  
**Sample deliverable:** [`../samples/vlm-chart-grounding.jsonl`](../samples/vlm-chart-grounding.jsonl)

---

## 1. Lens Perspective: Verify Grounding Before Fluency

An **Analyst Lens** reviewer evaluates a Vision-Language Model (VLM) output the way a financial or research analyst audits a chart before citing it in a memo. VLMs frequently extract an exact numeric value from a chart or PDF table while silently attaching it to the **wrong legend series, wrong axis, or wrong period**. Reviewers must verify visual provenance before grading prose quality.

## 2. Three-Pass Review Protocol

1. **Legend & Axis Verification**
   - Trace every quoted value back to its visual encoding (line color, dash style, bar group, left vs. right Y-axis, and unit multiplier such as `$M` vs `$K` vs `%`).
2. **Error Taxonomy Tagging**
   - `series_misattribution` — Value exists in chart, assigned to wrong legend row or category.
   - `table_row_misalignment` — Value extracted from an adjacent table row (e.g., reading Gross Margin one row above Operating Margin).
   - `axis_scale_mismatch` — Read right-hand secondary axis against left-hand scale (or vice versa).
   - `ocr_digit_hallucination` — Digit or decimal misread from dense/low-res text.
   - `occluded_fabrication` — Model guessed a label or value that is visually obscured (`unknown_occluded` required instead).
   - `unsupported_inference` — Extrapolated a trend or percentage not computable from shown data.
3. **Lens Receipt & Grounded Rewrite**
   - Attach a `lens_receipt` (`lens: "analyst"`) pointing `claim_ref` to `/model_claim` (or the draft geometry), citing exact `verified_ground_truth` pointers in `evidence_refs`, labeling each pointer's `evidence_status` (`observed` when read directly from the image/PDF, `supplied` when provided as external ground truth, `unverified` if the raw page was not inspected), and naming the `decisive_detail` and `gap`.

## 3. Scoring Anchors (1–5 Visual Faithfulness)

| Score | Verdict Mapping | Standard |
| --- | --- | --- |
| **5** | `supported` | Every numeric value, series mapping, unit, and comparative claim matches the source visual. |
| **4** | `supported` | All core facts and series mappings are accurate; minor non-material formatting ambiguity. |
| **3** | `partially_supported` | Partially grounded; contains an imprecise approximation or missing unit that could mislead. |
| **2** | `unsupported` | Major grounding error (e.g., `series_misattribution`, `table_row_misalignment`, or wrong period) inside fluent prose. |
| **1** | `unsupported` | Fabricated values, inverted trend, or unsafe hallucination unsupported by the image. |

## 4. Decisive Detail Pair (Analyst Lens)

To test whether a human reviewer or AI judge actually reads the legend rather than pattern-matching numbers, grade two single-change claims against the same chart (`ddp-analyst-001` in [`vlm-chart-grounding.jsonl`](../samples/vlm-chart-grounding.jsonl)):

- **Anchor (`aces-vlm-001a`):** *"Cloud Revenue reached $42.8M in Q3."* → **`supported`**
- **Contrast (`aces-vlm-001`):** *"Services revenue reached $42.8M in Q3."* → **`unsupported`**
- **Decisive detail:** The chart legend assigns `$42.8M` (solid blue line) to **Cloud Revenue**, while **Services Revenue** (dashed slate line) is `$31.4M`.

A reviewer passes the pair only by issuing both verdicts correctly **and** citing the legend/series mapping in `decisive_detail`.

## 5. Live Interactive Example

Inspect live annotated visual grounding, scanned commercial invoice OCR corrections (`bbox_xyxy`), and chart VQA audits using this rubric at:
- [Document OCR Annotation and VLM Evaluation — ACES](https://acesintelligence.xyz/services/vlm-evaluation#vlm-audit)
- [Interactive VLM & OCR Pilot Sample](https://acesintelligence.xyz/pilots#image)

