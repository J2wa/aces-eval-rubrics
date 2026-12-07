# Rubric 03 — Egocentric Video & Robotics (VLA) Action Boundary Annotation

**Maintained by:** ACES Intelligence ([acesintelligence.xyz/pilots#video](https://acesintelligence.xyz/pilots#video))  
**Sample deliverable:** [`../samples/egocentric-vla-actions.jsonl`](../samples/egocentric-vla-actions.jsonl)

---

## 1. Atomic Action Boundary Rules (30 fps Precision)

Vision-Language-Action (VLA) robotics policies degrade sharply when action start/end timestamps drift by even 0.3–0.6 seconds across pre-reach motion or post-release dwell.

- **`start_sec` (Onset):** Exact frame where purposeful hand/effector trajectory begins moving toward the target object—exclude idle hover or visual scanning.
- **`contact_sec` (Grasp / Engagement):** Exact frame where fingers or tool make stable physical contact with the object.
- **`end_sec` (Completion / Release):** Exact frame where contact releases or the sub-task state change completes (e.g., lid snaps shut, screw clears thread).

## 2. Occlusion & Uncertainty Protocol

Never invent object states hidden behind hands, forearms, or bins:
- Mark occluded intervals explicitly (`"occlusion": true`, `"occlusion_span_sec": [t1, t2]`).
- If an occluded object cannot be verified from surrounding frames, emit `"class": "unknown_occluded"` and route to senior QA rather than forcing a guess.

## 3. Multi-Workload Schema Coverage

Every annotated clip can support five downstream robotics & VLM workloads without re-watching from scratch:
1. **`vla`**: Atomic verb–noun spans + left/right hand contact timestamps.
2. **`vlm`**: Dense step-by-step state-change captions grounded to visual frames.
3. **`qa`**: Failure/recovery flags (dropped part, misaligned grasp, tool slip).
4. **`audio`**: Synchronization of acoustic contact cues (click, snap, tear) against visual frames.
5. **`planning`**: Hierarchical task graph (`goal` → `subtasks` → `preconditions`).
