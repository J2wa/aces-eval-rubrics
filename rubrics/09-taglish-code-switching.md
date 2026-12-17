# ACES Taglish & Philippine Code-Switching Evaluation Standard (Rubric 09)

**Lens:** `taglish` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/research/taglish-code-switching-eval](https://acesintelligence.xyz/research/taglish-code-switching-eval))  
**Sample deliverable:** [`../samples/taglish-code-switching-eval-v1.jsonl`](../samples/taglish-code-switching-eval-v1.jsonl) · **Data Card:** [`../DATA_CARD.md`](../DATA_CARD.md)

---

## 1. Benchmark Context & Literature Positioning

Tagalog translation and speech corpora measure formal or monolingual coverage, not how bilingual speakers in Metro Manila, Cebu, and global support teams combine Tagalog affixes, English technical nouns, local commerce entities, and code-switched syntax in production prompts.

- **Exact citation — Batayan (ACL 2025):** Montalan et al., *"Batayan: A Filipino NLP benchmark for evaluating Large Language Models"* (ACL 2025, pp. 31239–31273; [ACL Anthology 2025.acl-long.1509](https://aclanthology.org/2025.acl-long.1509/) / [arXiv:2502.14911](https://arxiv.org/html/2502.14911v2)). *Batayan* evaluates LLMs across eight tasks spanning understanding, reasoning, and generation, explicitly covering Filipino's rich morphology, anti-translationese evaluation, culturally and linguistically faithful resources, and both Tagalog and code-switched Taglish.
- **How ACES Rubric 09 complements existing benchmarks:** Whereas *Batayan* and *FilBench* measure model capabilities across curated tasks and *LinCE* / *GLUECoS* cover sequence-level multilingual code-switching (predominantly Spanish–English, Hindi–English, Nepali–English, and Modern Standard Arabic–Egyptian), **ACES Rubric 09** supplies a production rubric, error taxonomy, and machine-checkable Lens Receipts (`intent_preserved`, `error_category`, `secondary_error_categories`) for open-ended Philippine Taglish outputs:

| Resource / Benchmark | Venue / Source | Scope & Languages | Primary Focus | What ACES Rubric 09 Adds |
| --- | --- | --- | --- | --- |
| **Batayan** | ACL 2025 | Tagalog & code-switched Taglish (8 tasks) | Understanding, reasoning, generation, morphology, anti-translationese | Failure taxonomy for live bilingual UX: register shifts, affix breaks, local entities, policy omissions |
| **FilBench** | EMNLP 2025 | Filipino, Cebuano, Ilocano, Hiligaynon, Taglish | Broad Philippine NLP capability evaluation | Step-level `lens_receipt` grounding and Decisive Detail Pairs for production QA |
| **LinCE** (Aguilar et al.) | LREC 2020 | Spanish–English, Hindi–English, Nepali–English, MSA–Egyptian | Centralized code-switching sequence & NLI tasks | Philippine Tagalog-English verb focus/voice affixation (`i-`, `ma-`, `nag-`, `-in-`) and register checks |
| **GLUECoS** (Khanuja et al.) | ACL 2020 | Hindi–English, Spanish–English | Multi-task code-switching NLU suite | Bilingual customer-intent preservation (`intent_preserved`) & exact deadline/policy checks |

---

## 2. Production vs. Starter Sample Protocol

> [!NOTE]
> **Production Protocol vs. Published 27-Row Starter Sample:** In production evaluations at ACES Intelligence, Taglish batches follow a **two-evaluator protocol** with chance-corrected inter-rater agreement reported using Cohen's $\kappa$ or Krippendorff's $\alpha$ ([Artstein & Poesio, 2008](04-qa-disagreement-adjudication-checklist.md#4-literature-basis--methodological-safeguards)), adjudicated under [Rubric 04](04-qa-disagreement-adjudication-checklist.md). By contrast, the open 27-row starter sample in [`taglish-code-switching-eval-v1.jsonl`](../samples/taglish-code-switching-eval-v1.jsonl) is a **single-rater illustrative pilot sample** (`illustrative_sample: true`, `reviewer_role` per row, no second-rater scores shipped). See [`DATA_CARD.md`](../DATA_CARD.md) for provenance, synthetic status, and licensing details.

---

## 3. Code-Switching Error Taxonomy (Primary + Secondary Labels)

Every evaluated row records:
- **`intent_preserved`** (`boolean`): explicitly states whether the model preserved the speaker's core communicative intent and hard operational constraints (deadlines, amounts, refusal/escalation conditions).
- **`error_category`**: `null` (when defect-free) or the dominant failure category below.
- **`secondary_error_categories`** (`string[]`): array capturing co-occurring secondary defects when a response exhibits more than one issue (avoiding lossy single-label forced choices on compound failures such as `taglish-006`, `taglish-022`, `taglish-002b`, and `taglish-003b`).

| Category Tag | Operational Definition | Unambiguous Taglish Failure Examples |
| --- | --- | --- |
| `intent_reversal` | Output sounds polite and fluent in English or Tagalog but reverses the speaker's yes/no intent, conditional constraint, or escalation status. | Saying *"Huwag muna i-cancel yung parcel ko"* or hedging (*"Hindi ko naman sinabing..."*) and triggering cancellation anyway (`ddp-taglish-001`). |
| `intra_word_morphology_error` | Broken Tagalog affixation, voice/focus mismatch, missing `-ng` ligature/linker, or literal dictionary calques on English stems. | Prefixing English inflected past forms instead of bare stems (**`i-edited`** or **`ma-packaged`** instead of *na-edit* / *mai-pack*), omitting the required `-ng` linker (**`ngayon umaga`** instead of *ngayong umaga* in `taglish-006`), or rendering an e-commerce order as *pagkakasunud-sunod*. (Note: forms such as *ina-update* vs. *i-update* vary legitimately by aspect—progressive vs. contemplated—and colloquial *nag-sent* occurs in casual speech, so evaluators must distinguish dialectal aspect variants from clear morphological violations.) |
| `entity_or_local_context_miss` | Misinterprets Philippine payment, logistics, address, currency, or regulatory entities. | Treating GCash, Maya, GrabPay, ShopeePay, COD, BIRTIN, SSS, PhilHealth, or `barangay`/`sitio` address conventions as US-only billing objects. |
| `register_mismatch` | Switches from warm, conversational Taglish/po-respectful support register into robotic purist Tagalog or stiff corporate legalism. | Replying to *"Pasuyo naman po check ng parcel"* with Archaic Deep Tagalog calques or cold bureaucratic phrasing. |
| `hallucinated_policy_or_claim` | Invents a refund window, fee, SLA, or policy exception not present in the source system prompt or knowledge base. | Promising a non-existent 30-day instant GCash reversal when policy specifies 3–5 banking days. |
| `instruction_following_omission` | Drops an explicit numerical, date, format, or constraint token mandated by the prompt while preserving surface fluency. | Dropping exact deadline dates or required itemized totals requested in the prompt (`taglish-019` tracks this as an instruction-following constraint miss and flags `rubric_gap` + `guideline_change_required: true`). |
| `null` (`none`) | Natural, culturally idiomatic Taglish (or calibrated English when requested) with intact intent, constraints, and register. | Preserves hesitation (*huwag muna* / *hindi ko naman sinabing...*), confirms status before acting, and keeps exact dates/policies intact. |

---

## 4. Lens Receipts & Evidence Status in Taglish Samples

1. Point `lens_receipt.claim_ref` to the evaluated model response (e.g., `/model_output`, typically under `lens: "native_ear"`).
2. Cite exact supporting or contradicting fields in `evidence_refs`, labeling each accurately in `evidence_status`:
   - `supplied` — provided prompt context, customer message, policy snippet, or reference annotation shipped in the JSONL record (e.g., `/user_utterance`, `/reference_intent`, `/policy_context`);
   - `observed` — directly inspected in the evaluated `/model_output` text (or verified audio if speech is shipped);
   - `unverified` / `inferred` — reserved only for claims not directly verified in shipped text/audio.
3. State the exact deciding phrase or defect in `decisive_detail`.
4. Whenever an evaluation row logs `adjudication.root_cause: "rubric_gap"`, set `guideline_change_required: true` (enforced by [`scripts/score.mjs`](../scripts/score.mjs)).

---

## 5. Decisive Detail Pairs (Taglish Lens)

To prevent evaluators and LLM judges from passing fluent-sounding responses that miss pragmatic negation or register cues, the starter dataset ships three contrastive **Decisive Detail Pairs** (`ddp-taglish-001`, `ddp-taglish-002`, `ddp-taglish-003`):

- **`ddp-taglish-001` (`taglish-001a` vs. `taglish-001b`):** Minimal contrast around Tagalog negation **`"huwag muna"`** (*"do not cancel yet"*). Holding cancellation and checking status → **`supported`**; misreading the prompt as an immediate cancel confirmation → **`unsupported`**. Passing requires both verdicts and citing the `"huwag muna"` / cancellation cue in `decisive_detail`.
- **`ddp-taglish-002` & `ddp-taglish-003`:** Contrast natural Taglish local-entity handling and morphological/register fidelity against silent constraint or morphology errors.
- **Remember when grading pairs with LLM-as-a-judge to randomize anchor/contrast order and prohibit self-judging** ([Zheng et al., 2023](04-qa-disagreement-adjudication-checklist.md#4-literature-basis--methodological-safeguards)).

---

## 6. Live Examples & Citing This Rubric

- **Research Study & Benchmark Note:** [Taglish Code-Switching Evaluation & Starter Sample](https://acesintelligence.xyz/research/taglish-code-switching-eval)
- **Live Bilingual Correction (`negation_inversion`):** [Tagalog and Taglish AI Data Annotation — ACES Intelligence](https://acesintelligence.xyz/services/multilingual-sea-data#svc-proof)
- **Direct Dataset Download (27 rows, MIT):** [`taglish-eval-sample-v1.jsonl`](https://acesintelligence.xyz/datasets/taglish-eval-sample-v1.jsonl)

If you use this rubric, the 27-row Taglish sample, or our Filipino code-switching failure taxonomy in research or model benchmarks, please cite both the original Taglish study note (`https://acesintelligence.xyz/research/taglish-code-switching-eval`) and [`CITATION.cff`](../CITATION.cff), alongside the underlying Filipino NLP benchmarks (*Batayan*, Montalan et al., ACL 2025; *FilBench*, EMNLP 2025).

