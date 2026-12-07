# ACES Operator Lens — Egocentric Video & Robotics (VLA) Action Bounds (Rubric 03)

**Lens:** `operator` · **Method:** [ACES Lens Method](../METHOD.md) · **Schema:** [`lens-receipt.schema.json`](../schemas/lens-receipt.schema.json)  
**Maintained by:** ACES Intelligence ([acesintelligence.xyz/services/egocentric-video-vla](https://acesintelligence.xyz/services/egocentric-video-vla))  
**Sample deliverable:** [`../samples/egocentric-vla-actions.jsonl`](../samples/egocentric-vla-actions.jsonl)

---

## 1. Lens Perspective: Policy-Ready Timing Precision

An **Operator Lens** reviewer inspects first-person video the way a robotics engineer trains a Vision-Language-Action (VLA) manipulation policy. Policies degrade sharply when action start/end timestamps drift by even 0.3–0.6 seconds across pre-reach hover or post-release dwell, or when annotators hallucinate hidden object states during hand occlusion.

## 2. Atomic Action Boundary Rules (30 fps Precision)

- **`start_sec` (Onset):** Exact frame where purposeful hand/effector trajectory begins moving toward the target object—exclude idle hover or visual scanning.
- **`contact_sec` (Grasp / Engagement):** Exact frame where fingers or tool make stable physical contact with the object.
- **`end_sec` (Completion / Release):** Exact frame where contact releases or the sub-task state change completes (e.g., lid snaps shut, screw clears thread).

## 3. Occlusion & Uncertainty Protocol

Never invent object states hidden behind hands, forearms, or bins:
- Mark occluded intervals explicitly (`"occlusion": true`, `"occlusion_span_sec": [t1, t2]`).
- If an occluded object cannot be verified from surrounding frames, emit `"class": "unknown_occluded"` and route to senior QA rather than forcing a guess.
- In the attached `lens_receipt`, label directly inspected frames as `observed` and any unobserved occluded span as `unverified` so downstream pipelines never mistake extrapolated states for observed ground truth.

## 4. Multi-Workload Schema Coverage

Every annotated clip can support five downstream robotics & VLM workloads without re-watching from scratch:
1. **`vla`**: Atomic verb–noun spans + left/right hand contact timestamps.
2. **`vlm`**: Dense step-by-step state-change captions grounded to visual frames.
3. **`qa`**: Failure/recovery flags (dropped part, misaligned grasp, tool slip).
4. **`audio`**: Synchronization of acoustic contact cues (click, snap, tear) against visual frames.
5. **`planning`**: Hierarchical task graph (`goal` → `subtasks` → `preconditions`).

## 5. Decisive Detail Pair (Operator Lens)

To verify that a reviewer or temporal-grounding judge enforces the onset boundary rule instead of accepting loose pre-reach spans, grade two candidate spans for the same grasp (`ddp-operator-001` in [`egocentric-vla-actions.jsonl`](../samples/egocentric-vla-actions.jsonl)):

- **Anchor (`aces-ego-001`):** Candidate span `[1.53, 2.97]` starts at purposeful reach onset (`1.53s`), with contact at `1.70s` and release at `2.97s` → **`supported`**
- **Contrast (`aces-ego-001b`):** AI draft span `[1.10, 3.40]` includes `0.43s` of idle pre-reach hover and `0.43s` of post-fold dwell → **`unsupported`**
- **Decisive detail:** The Operator Lens schema defines `start_sec` as purposeful hand trajectory toward the target (`1.53s`), excluding idle hover (`1.10s–1.53s`) and post-release dwell (`2.97s–3.40s`).
