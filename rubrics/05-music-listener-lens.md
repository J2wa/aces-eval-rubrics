# ACES Listener Lens — Music Annotation and Decisive Detail Pairs (Rubric 05)

**Lens:** `listener` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)

Use Listener Lens to connect a listener's search to a sound, lyric, or moment in a track. Each track has a musical profile, an experiential profile, a set of timestamped moments, and reviewed search prompts.

[Blank track template](../templates/music-listener-lens.json) · [Worked track record](../samples/music-listener-lens.jsonl)

## Annotate a track

1. Enter the track identity. Listen through once for genre, instrumentation, arrangement and vocal production. Use a broader instrument family when the precise instrument is uncertain.
2. Timestamp the signature instrumental moment and each indexed lyric passage. Use minutes, seconds and hundredths (MM:SS.ss), with an end later than the start. Assign unique stanza IDs. For an instrumental track or unavailable lyrics, export an empty `indexed_lyric_moments` array.
3. Preserve supplied or verified words in `raw_lyric_text`. Write the implied meaning in `subtext_translation`. Use the stanza's `evidence_note` to explain the cues behind its themes and any limits on the interpretation.
4. Use `interpretation_evidence` to explain listening suggestions and sensory impressions. Point `field_ref` to the specific tag being explained. Cite a stanza ID or a field in the track record. When evidence is unavailable, leave the reference list empty, explain the gap and withhold that tag as support for search verdicts.
5. Write prompts in language a listener might type. Keep the strings in `listener_search_prompts`. For each, add one entry to `listener_search_reviews` with its `claim_ref` JSON Pointer to `/listener_search_prompts/<index>`, `verdict`, `evidence_refs`, `evidence_status` map, `decisive_detail`, and optional `evidence_note`. For compound searches, account for each material requirement.

## Score lyric moments

Score how readily the excerpt works as a standalone caption. Set `is_peak_emotional_line` independently after considering the passage in the track. More than one passage may qualify.

| Caption-ready score | Anchor |
| --- | --- |
| 1 | The excerpt needs the surrounding verse to communicate a coherent thought. |
| 2 | The thought is partly recoverable, but an essential reference is missing. |
| 3 | The excerpt makes sense alone and loses some meaning outside the verse. |
| 4 | The excerpt conveys a clear thought and retains most of its expressive force. |
| 5 | The excerpt is self-contained and expressive when quoted alone. |

The template's score of 3, false flag, stanza ID, empty strings and zero times are editing placeholders. Review them before export. Remove unused records and prompts.

## Evaluate listener fit (Lens Receipts & Decisive Detail Pairs)

| Verdict | Decision rule |
| --- | --- |
| `supported` | Observed or supplied evidence supports every material part of the search, with zero `unverified` references in `evidence_status`. |
| `partially_supported` | Grounded evidence supports at least one material part, while another part lacks verification (`unverified`), lacks support, or conflicts with the source. Name the gap. |
| `unsupported` | Supplied metadata or observed audio directly contradicts at least one material part of the search (with at least one `observed` or `supplied` reference). Name the contradiction. |
| `insufficient_evidence` | Evidence is missing or insufficient to confirm or refute any material part of the search. Explain whether audio or lyrics are unavailable. |

Each entry in `listener_search_reviews` functions as a **Lens Receipt** (`lens: "listener"`):
- Label every cited reference in `evidence_status` as `observed` (checked against the audio recording), `supplied` (provided lyrics, title, or metadata), `inferred`, or `unverified` (not yet checked against a recording).
- Per [`METHOD.md`](../METHOD.md), an `unverified` reference cannot justify a `supported` verdict, and both `supported` and `unsupported` require at least one grounded (`observed` or `supplied`) reference. When audio-dependent qualities (e.g., vocal timbre or instrumentation) are `unverified`, assign **`partially_supported`** if supplied metadata/lyrics establish other requirements, or **`insufficient_evidence`** if no material requirement can be verified or refuted.
- State the deciding fact or absence in `decisive_detail`.

For a **Decisive Detail Pair (Listener Lens)**—originally introduced here as a *Listener Fit Pair*—change one detail in a search and grade both prompts independently against the same track. In the sample (`ddp-listener-001`), the final two prompts ask about concealing affection. The second adds that the other person explicitly said they moved on. The casual greeting supports concealed affection. An unanswered notification leaves the added claim unresolved. A reviewer passes the pair by giving both expected verdicts and citing the detail that decides them.

References beginning with a slash are JSON Pointers into the same record. Array positions start at zero. Other references are stanza IDs. Update affected pointers when reordering arrays.

The worked example uses the supplied track description, timestamps and lyric excerpts. Its sound and performance descriptions are illustrative and have not been independently checked against a recording, so audio-dependent fields are labeled `unverified` in `evidence_status`: review #1 (`"quiet breathy female vocals…"`) is therefore `partially_supported` (not `supported`), review #2 (`"drum and bass fast tempo…"`) is `unsupported` against supplied metadata, and review #3 (`"175 BPM…"`) is `insufficient_evidence`.

## Live Interactive Example

Inspect the interactive music section breakdown, timestamped cue map, Listener Lens search-fit audit, and matching JSONL deliverable at:
- [Interactive Music Pilot Sample (`pilots#music`)](https://acesintelligence.xyz/pilots#music)

