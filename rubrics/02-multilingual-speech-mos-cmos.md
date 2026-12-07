# ACES Native Ear Lens — Multilingual Speech MOS/CMOS & Code-Switching (Rubric 02)

**Lens:** `native_ear` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/speech-ai-evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation))  
**Sample deliverable:** [`../samples/speech-code-switching-mos.jsonl`](../samples/speech-code-switching-mos.jsonl)

---

## 1. Lens Perspective: Meaning, Tone & Naturalness Together

A **Native Ear Lens** reviewer listens the way a native bilingual speaker (for example, Tagalog/Taglish–English or regional SEA–English) experiences a real call or voice assistant. Word-error rates and raw 1–5 MOS averages miss polite register shifts, dropped negations across language boundaries, and abrupt prosody breaks at code-switch points.

## 2. Signed CMOS Convention (Prevent Sign-Inversion Bugs)

For pairwise listening tests (`Clip A` vs `Clip B`, or `Clip C` vs `Clip D`), define the sign convention explicitly on every schema:

- **`+2` / `+1`**: Left clip (`Clip A` / `Clip C`) clearly or slightly preferred.
- **`0`**: Equivalent quality / no meaningful listener preference.
- **`-1` / `-2`**: Right clip (`Clip B` / `Clip D`) slightly or clearly preferred.

Always store both the integer `cmos` and the explicit `preferred_clip` string so downstream pipelines cannot invert the sign.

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
