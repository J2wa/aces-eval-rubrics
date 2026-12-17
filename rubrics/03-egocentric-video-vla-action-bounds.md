# ACES Operator Lens — Egocentric Video & Robotics (VLA) Action Bounds (Rubric 03)

**Lens:** `operator` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/egocentric-video-vla](https://acesintelligence.xyz/services/egocentric-video-vla))  
**Sample deliverable:** [`../samples/egocentric-vla-actions.jsonl`](../samples/egocentric-vla-actions.jsonl)

---

## 1. Lens Perspective: Policy-Ready Timing Precision

An **Operator Lens** reviewer inspects first-person video the way a robotics engineer trains a Vision-Language-Action (VLA) manipulation policy. In short manipulation primitives (e.g., reach-to-grasp or tool release), drifting boundaries by several tenths of a second mixes idle pre-reach hover or post-release dwell into the skill window, teaching policies hesitant or delayed termination behaviors (cf. temporal action boundary annotation protocols such as Damen et al., *EPIC-KITCHENS-100*).

## 2. Atomic Action Boundary Rules (30 fps Integer Frame Precision)

Store both integer frame indices (`start_frame`, `contact_frame`, `end_frame` at the declared `fps`) and derived timestamps (`round(frame / fps, 3)`):

- **`start_frame` / `start_sec` (Onset):** First integer frame where purposeful hand/effector trajectory begins moving toward the target object—exclude idle hover or visual scanning.
- **`contact_frame` / `contact_sec` (Grasp / Engagement):** First integer frame where fingers or tool make stable physical contact with the object.
- **`end_frame` / `end_sec` (Completion / Release):** Precedence rule: mark **physical release** (`contact broken`) for pick/place/insert skills; for attached-tool or latched skills (e.g., snapping a lid, clearing a thread), mark **observable state-change completion** and document `end_boundary_rule` in the schema.

## 3. Occlusion & Uncertainty Protocol

Never invent object states hidden behind hands, forearms, or bins:
- Mark visibly occluded intervals explicitly (`"occlusion": true`, `"occlusion_frame_range": [f1, f2]`, `"occlusion_span_sec": [t1, t2]`).
- If an occluded object cannot be verified from surrounding frames, emit `"class": "unknown_occluded"` and route to senior QA rather than forcing a guess.
- **Distinguish occlusion timing from hidden state:** In the attached `lens_receipt`, the interval during which a wrist/bin blocks view (`/occlusion_span_sec`) may be labeled `observed` if the occlusion itself is directly visible, while any unverified hidden object or manipulation state behind that occlusion (e.g., `/hidden_fastener_rotation_state`) **must** be labeled `unverified` so downstream pipelines never mistake extrapolated states for observed ground truth.

## 4. Multi-Workload Schema Coverage

Every annotated clip can support five downstream robotics & VLM workloads without re-watching from scratch:
1. **`vla`**: Atomic verb–noun spans + left/right hand frame/contact timestamps.
2. **`vlm`**: Dense step-by-step state-change captions grounded to visual frames.
3. **`qa`**: Failure/recovery flags (dropped part, misaligned grasp, tool slip).
4. **`audio`**: Synchronization of acoustic contact cues (click, snap, tear) against visual frames.
5. **`planning`**: Hierarchical task graph (`goal` → `subtasks` → `preconditions`).

## 5. Decisive Detail Pair (Operator Lens)

To verify that a reviewer or temporal-grounding judge enforces the onset boundary rule instead of accepting loose pre-reach spans, grade two candidate spans for the same grasp (`ddp-operator-001` in [`egocentric-vla-actions.jsonl`](../samples/egocentric-vla-actions.jsonl)):

- **Anchor (`aces-ego-001`):** Candidate span frames `[46, 89]` (`[1.533s, 2.967s]` at 30 fps) starts at purposeful reach onset frame 46 (`1.533s`), with contact at frame 51 (`1.700s`) and release at frame 89 (`2.967s`) → **`supported`**
- **Contrast (`aces-ego-001b`):** AI draft span frames `[33, 102]` (`[1.100s, 3.400s]`) includes `0.433s` of idle pre-reach hover and `0.433s` of post-fold dwell → **`unsupported`**
- **Decisive detail:** The Operator Lens schema defines `start_sec` as purposeful hand trajectory toward the target (frame 46 / `1.533s`), excluding idle hover (`1.100s–1.533s`) and post-release dwell (`2.967s–3.400s`).

## 6. Live Interactive Example

Watch the 30 fps first-person manipulation clips with frame-level reach/contact/release bounds (`frames 46, 51, 89`), wrist occlusion spans, and multi-workload JSONL at:
- [Egocentric Video Data for Robotics and VLA](https://acesintelligence.xyz/services/egocentric-video-vla#svc-proof)
- [Direct Sample JSONL Download (`egocentric-vla-sample-v1.jsonl`)](https://acesintelligence.xyz/datasets/egocentric-vla-sample-v1.jsonl)

