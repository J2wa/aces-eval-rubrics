# ACES Counsel Lens — Legal & Contract AI Clause Verification (Rubric 07)

**Lens:** `counsel` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/legal-ai-evaluation](https://acesintelligence.xyz/services/legal-ai-evaluation))  
**Sample deliverable:** [`../samples/legal-counsel-lens.jsonl`](../samples/legal-counsel-lens.jsonl)

---

## 1. Lens Perspective: Trace Every Claim to Its Governing Clause

A **Counsel Lens** reviewer (Juris Doctor / bar-admitted attorney or legal compliance specialist) audits legal AI outputs the way supervising counsel checks an associate's memo before a client relies on it. Summaries that state the headline obligation while silently dropping a liability carve-out, notice deadline, or governing-law exception are materially wrong.

## 2. Three-Pass Legal Verification Protocol

1. **Clause-Level Provenance**
   - Map every legal assertion in the model's summary or redline to the exact contract section, subsection, or statutory provision.
2. **Exception & Carve-Out Audit**
   - Check cross-referenced sections (`Subject to Section X`, `Except as provided in…`, liability caps, indemnity exclusions, termination cures) that narrow or override the headline clause.
3. **Lens Receipt & Risk Classification**
   - Attach a `lens_receipt` (`lens: "counsel"`) with `jurisdiction` scoped on the record (e.g., `PH` for Philippine statutes/civil law vs. `US-DE` for Delaware commercial SaaS governance), `evidence_refs` pointing to the governing clauses, `evidence_status` set to `observed` (verified directly against the contract text) or `supplied`, `decisive_detail` naming the exact controlling clause or carve-out, and `gap` documenting any silent omission or misstated scope.

## 3. Verdict Mapping

| Verdict | Standard |
| --- | --- |
| `supported` | Every material obligation, exception, cap, and clause citation matches the governing text. |
| `partially_supported` | Captures the primary obligation accurately but omits a secondary qualifier or cross-reference. Name the gap. |
| `unsupported` | Silently drops a material carve-out, misstates liability allocation, or fabricates a clause/citation. |
| `insufficient_evidence` | Referenced exhibit, schedule, or governing amendment is absent from the supplied document set (e.g., `aces-legal-002` when cited Schedule C is missing). |

## 4. Decisive Detail Pair (Counsel Lens)

To test whether a reviewer or legal LLM judge traces cross-referenced carve-outs instead of stopping at the first sentence of an indemnity clause, grade two summaries of the same SaaS Master Services Agreement (`ddp-counsel-001` in [`legal-counsel-lens.jsonl`](../samples/legal-counsel-lens.jsonl)):

- **Anchor (`aces-legal-001a`):** States that Vendor indemnifies Customer for third-party IP claims, **subject to the Section 9.2 carve-out** excluding claims caused by Customer's unauthorized modifications or third-party combinations → **`supported`**
- **Contrast (`aces-legal-001`):** States unconditionally that Vendor covers all third-party IP claims without noting the Section 9.2 carve-out → **`unsupported`**
- **Decisive detail:** Section 9.2 explicitly carves out IP claims arising from Customer's unauthorized modifications or combination with non-Vendor software, so an unconditional indemnity summary misstates Vendor liability.

## 5. Literature Basis & Empirical Benchmarks

- **Hallucination auditing & jurisdiction scoping (Magesh et al., 2025):** In *Hallucination-Free? Assessing the Reliability of Leading AI Legal Research Tools* (*Journal of Empirical Legal Studies*), empirical testing found that even leading commercial legal AI tools hallucinated on **more than 17%** of benchmark legal queries. This motivates Counsel Lens's strict fabricated-citation checks (`unsupported`), explicit clause pointers, and per-record `jurisdiction` tagging (`PH`, `US-DE`, etc.).
- **Reasoning taxonomy alignment (LegalBench, Guha et al., NeurIPS 2023):** LegalBench organizes 162 legal evaluation tasks into six reasoning categories (*issue-spotting*, *rule-recall*, *rule-application*, *rule-conclusion*, *interpretation*, and *rhetorical understanding*). ACES Counsel Lens receipts operationalize fine-grained *rule-application* and *exception/carve-out interpretation* directly against supplied contract text.

## 6. Live Interactive Example

Inspect a fictional commercial SaaS MSA clause audit (`§ 9.1` / `§ 9.2(b)` / `§ 11.4`), omitted carve-out correction, and jurisdiction/reviewer scope at:
- [Legal AI Evaluation and Contract Review QA](https://acesintelligence.xyz/services/legal-ai-evaluation#svc-proof)
- [Interactive Legal Pilot Sample](https://acesintelligence.xyz/pilots#legal)


