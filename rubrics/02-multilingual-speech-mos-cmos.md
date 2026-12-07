# Rubric 02 — Multilingual Speech MOS / CMOS & Code-Switching Evaluation

**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/speech-ai-evaluation](https://acesintelligence.xyz/services/speech-ai-evaluation))  
**Sample deliverable:** [`../samples/speech-code-switching-mos.jsonl`](../samples/speech-code-switching-mos.jsonl)

---

## 1. Signed CMOS Convention (Prevent Sign-Inversion Bugs)

For pairwise listening tests (`Clip A` vs `Clip B`, or `Clip C` vs `Clip D`), define the sign convention explicitly on every schema:

- **`+2` / `+1`**: Left clip (`Clip A` / `Clip C`) clearly or slightly preferred.
- **`0`**: Equivalent quality / no meaningful listener preference.
- **`-1` / `-2`**: Right clip (`Clip B` / `Clip D`) slightly or clearly preferred.

Always store both the integer `cmos` and the explicit `preferred_clip` string so downstream pipelines cannot invert the sign.

## 2. Five Evaluation Axes

1. **Acoustic Naturalness (MOS 1–5):** Voice timbre, breathing, absence of metallic/vocoder artifacts.
2. **Prosody & Intent:** Whether stress, pauses, and rising/falling intonation match conversational intent (especially polite vs. abrupt phrasing).
3. **Code-Switching Fluency (e.g., Taglish / SEA–English):** Smooth phonetic transitions when speakers switch languages mid-clause without unnatural robotic cadence shifts.
4. **Named-Entity & Domain Pronunciation:** Local street names, surnames, brand names, currencies, and clinical/technical terms.
5. **Acoustic Realism:** Intelligibility and turn-taking behavior under street, café, or call-center background noise.

## 3. Mandatory Timestamped Evidence

Any score `< 4.0` or any CMOS preference `!= 0` requires at least one timestamped note (`[mm:ss.s]`) identifying what the reviewer actually heard (e.g., `[00:04.2] English-to-Tagalog switch drops syllable stress on "papunta"`).
