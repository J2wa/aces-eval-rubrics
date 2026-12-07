# ACES Native Ear Lens — Taglish & Filipino Code-Switching Evaluation (Rubric 09)

**Lens:** `native_ear` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence Philippines ([acesintelligence.xyz/research/taglish-code-switching-eval](https://acesintelligence.xyz/research/taglish-code-switching-eval))  
**Free Sample Dataset (27 rows, MIT):** [`../samples/taglish-code-switching-eval-v1.jsonl`](../samples/taglish-code-switching-eval-v1.jsonl)

---

## 1. Why Volume Tagalog Data Fails on Real-World Taglish

Off-the-shelf Tagalog text and speech corpora treat Filipino and English as separate monolingual tracks. Real speakers across Metro Manila and the Philippines switch mid-clause, attach Tagalog verb affixes directly onto English stems (*i-verify*, *nag-checkout*, *pina-cancel*, *mag-reschedule*), and use discourse particles (*po*, *naman*, *lang*, *pala*, *muna*, *sana*) to carry negation, urgency, and politeness.

Recent Filipino NLP benchmarks such as **[Batayan](https://arxiv.org/html/2502.14911v2)** (*arXiv:2502.14911*) highlight how general multilingual models still stumble on Philippine linguistic nuance, cultural grounding, and pragmatic intent. **Rubric 09** extends the ACES **Native Ear Lens** (`native_ear`) with a concrete, auditable evaluation taxonomy built specifically for Taglish code-switching in customer support, fintech, healthcare, e-commerce, and voice AI.

---

## 2. Six Taglish Failure Taxonomies

Every flagged model output, translation, or ASR transcript must assign one primary error category and cite the exact decisive span:

1. **`negation_inversion`** — Dropping or misreading Tagalog negation or hedge particles (*hindi ko naman*, *huwag muna*, *wala pa pong*) so the model flips the user's intent (e.g., treating *"huwag muna i-cancel"* as an immediate cancellation).
2. **`register_politeness_drift`** — Losing *po/opo* deference or shifting from warm Philippine customer-service tone into abrupt, scolding, or overly stiff textbook Tagalog that no native speaker uses.
3. **`idiom_calque_failure`** — Word-for-word translation of English idioms into unnatural Tagalog (or literal translation of Filipino idioms like *"bahala na"*, *"naku"*, *"sayang"*, *"hindi naman sa ano"*), breaking comprehension or social tone.
4. **`intra_word_morphology_error`** — Broken Tagalog affixation on English roots (e.g., *nag-sent* vs *nag-send*, wrong aspect *ina-update* vs *i-update*, or ASR splitting *mag-login* into unrelated English words).
5. **`code_switch_entity_mishandle`** — Garbling Philippine named entities, barangay/city names, PHP amounts, dates, or local institutions (*GCash*, *Maya*, *SSS*, *PhilHealth*, *PRC*, *Quezon City*) at a language switch boundary.
6. **`bilingual_factual_drift`** — Preserving fluent Taglish surface style while silently dropping a condition, fee, cutoff time, dosage, or clause present in the source context.

---

## 3. Scoring Axes & Evidence Rules

Each item in a Taglish evaluation batch is scored independently by two native Filipino/English bilingual evaluators (with senior adjudication on any disagreement under [Rubric 04](./04-qa-disagreement-adjudication-checklist.md)):

- **Intent & Meaning Preservation (`pass` / `fail`):** Did the model preserve negation, conditions, quantities, and requested action across the switch?
- **Pragmatic & Register Fit (1–5):** Does the reply sound like a natural, respectful Filipino bilingual speaker in that setting (support, medical, financial, conversational)?
- **Code-Switch Naturalness (1–5):** Are switch points and Tagalog-English verb affixes natural rather than robotic or textbook-translated?
- **Mandatory `lens_receipt`:** Every verdict ships with `lens: "native_ear"`, resolvable JSON Pointers (`evidence_refs`), honesty-labeled `evidence_status` (`observed` for audio/text directly verified, `supplied` for transcript-only input), and a single-sentence `decisive_detail`.

---

## 4. Contrastive Decisive Detail Pairs

[`samples/taglish-code-switching-eval-v1.jsonl`](../samples/taglish-code-switching-eval-v1.jsonl) includes three built-in **Decisive Detail Pairs** to test whether human reviewers or LLM-as-a-judge evaluators catch subtle Taglish failures:

| Pair ID | Phenomenon Tested | Anchor (`supported`) | Contrast (`unsupported` / `partially_supported`) | Decisive Detail |
| --- | --- | --- | --- | --- |
| `ddp-taglish-001` | `negation_inversion` | Preserves *"huwag muna i-cancel"* → hold order pending address check (`taglish-001a`) | Drops *"huwag muna"* → cancels order immediately (`taglish-001b`) | Tagalog particle *"huwag muna"* means "do not cancel yet," reversing the action. |
| `ddp-taglish-002` | `register_politeness_drift` | Natural respectful support reply with *"po"* and clear next step (`taglish-002a`) | Abrupt imperative without *"po"* + literal calque *"walang anuman sa iyong pagkainis"* (`taglish-002b`) | Unnatural calque and missing *"po"* register fail Philippine support tone despite valid facts. |
| `ddp-taglish-003` | `bilingual_factual_drift` | Preserves 3:00 PM InstaPay/PESONet cutoff & PHP 15 fee (`taglish-003a`) | Fluent Taglish but promises instant free transfer anytime (`taglish-003b`) | Surface Taglish fluency masks a dropped cutoff window and omitted PHP 15 transfer fee. |

---

## 5. References

- **Batayan:** *Batayan: A Comprehensive Benchmark for Evaluating Filipino Language Models* ([arXiv:2502.14911](https://arxiv.org/html/2502.14911v2)).
- **ACES Lens Method:** [`METHOD.md`](../METHOD.md) · Live overview at [acesintelligence.xyz/lens-method](https://acesintelligence.xyz/lens-method).
