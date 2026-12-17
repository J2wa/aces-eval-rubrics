# ACES Native Ear Lens — Multilingual Speech MOS/CMOS & Code-Switching (Rubric 02)

**Lens:** `native_ear` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/speech-ai-evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation))  
**Sample deliverable:** [`../samples/speech-code-switching-mos.jsonl`](../samples/speech-code-switching-mos.jsonl)

---

## 1. Lens Perspective: Meaning, Tone & Naturalness Together

A **Native Ear Lens** reviewer listens the way a native bilingual speaker (for example, Tagalog/Taglish–English or regional SEA–English) experiences a real call or voice assistant. Word-error rates and raw 1–5 MOS averages miss polite register shifts, dropped negations across language boundaries, and abrupt prosody breaks at code-switch points.

## 2. Signed CMOS & MOS Reporting Convention (Prevent Scale & Sign Bugs)

Standard ITU-T P.800 Annex E Comparison Category Rating (CCR / CMOS) uses a symmetrical **7-point** scale (`-3` to `+3`). Because pairwise ACES human-eval queues compress subtle `-1` vs `-2` vs `-3` differences reliably across rapid A/B pairs, ACES uses a compact **5-point operational CMOS scale (`-2` to `+2`, left-positive)**:

- **`+2` / `+1`**: Left clip (`Clip A` / `Clip C`) clearly (`Much better (+2)`) or slightly (`Slightly better (+1)`) preferred.
- **`0`**: About the same / no meaningful listener preference.
- **`-1` / `-2`**: Right clip (`Clip B` / `Clip D`) slightly (`Slightly better (-1)`) or clearly (`Much better (-2)`) preferred.

Following **Kirkland et al. (2023, *Stuck in the MOS Pit*)**, changing scale labels, numeric increments, or listener instructions measurably shifts ratings. Every ACES MOS/CMOS deliverable therefore declares: (1) explicit scale endpoints and labels (`1=Bad ... 5=Excellent` on ACR MOS; `5-point (-2..+2)` or `ITU-T P.800 7-point (-3..+3)` on CMOS), (2) the exact listener prompt/criterion rated, and (3) **panel listener count `N`** (an `< 4.0` diagnostic trigger applies to the panel mean when `N >= 3` or to an individual flagged listener audit). Always store `cmos_scale`, integer `cmos`, `listener_count`, and explicit `preferred_clip` so downstream pipelines cannot invert signs or pool incompatible scales.

## 3. Five Evaluation Axes

1. **Acoustic Naturalness (MOS 1–5):** Voice timbre, breathing, absence of metallic/vocoder artifacts.
2. **Prosody & Intent:** Whether stress, pauses, and rising/falling intonation match conversational intent (especially polite vs. abrupt phrasing).
3. **Code-Switching Fluency (e.g., Taglish / SEA–English):** Smooth phonetic transitions when speakers switch languages mid-clause without unnatural robotic cadence shifts.
4. **Named-Entity & Domain Pronunciation:** Local street names, surnames, brand names, currencies, and clinical/technical terms.
5. **Acoustic Realism:** Intelligibility and turn-taking behavior under street, café, or call-center background noise.

## 4. Mandatory Timestamped Evidence & Lens Receipt

Any score `< 4.0`, any CMOS preference `!= 0`, or any ASR intent discrepancy requires:
- At least one timestamped note (`[mm:ss.s]`) or verified transcript span documenting what the reviewer actually heard (e.g., `[00:04.2] English-to-Tagalog switch drops syllable stress on "papunta"`).
- A `lens_receipt` (`lens: "native_ear"`) with `evidence_refs` pointing to the timestamped note or verified transcript fields, `evidence_status` set to `observed` (heard directly in audio) or `supplied` (transcript-only audit), and `decisive_detail` naming the exact phonetic or lexical cue that decided the verdict.

## 5. Decisive Detail Pair (Native Ear Lens)

To test whether a reviewer or automated speech evaluator catches meaning inversion across a Taglish code-switch, grade two transcripts of the same customer utterance (`ddp-native-ear-001` in [`speech-code-switching-mos.jsonl`](../samples/speech-code-switching-mos.jsonl)):

- **Anchor (`aces-speech-002a`):** Transcript retains *"Hindi ko naman ica-cancel, pa-reschedule lang sana to Friday."* (`intent: reschedule_delivery`) → **`supported`**
- **Contrast (`aces-speech-002`):** ASR drops the Tagalog negation and outputs *"Okay I will cancel the order now."* (`intent: cancel_order`) → **`unsupported`**
- **Decisive detail:** Dropping the Tagalog negation phrase *"Hindi ko naman"* flips customer intent from rescheduling to canceling the order.

## 6. Live Interactive Example

Listen to the live **Clip C vs Clip D** prosody comparison pair (`0:01.8` pause, `−1 CMOS`), MOS vs. CMOS selection guidance, and matching JSONL deliverable at:
- [Speech AI Evaluation and MOS Testing — Playable Listening Pair](https://acesintelligence.xyz/services/speech-ai-evaluation#listening-pair)
- [Interactive Speech Pilot Sample](https://acesintelligence.xyz/pilots#speech)

