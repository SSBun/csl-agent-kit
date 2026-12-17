# Task Entry Guidance

Read this guidance during Task entry or resume. For a lifecycle-only request, read Task State Semantics and follow the selected Skill's stop branch. [Task Target Alignment](task-target-alignment.md), [Task State Transitions](task-state-transitions.md), and the selected Skill retain their existing decision authority.

## Task State Semantics

The task system uses Pending, In Progress, In Review, Paused, Blocked, Cancelled and Completed. Pending is waiting for execution, Paused is an intentional interruption with saved recovery information, and Blocked has a concrete obstacle. There is no Suspended state. In task-management context, pause, suspend, stash, and equivalent requests mean the Paused procedure; they do not mean Git stash or process suspension.

For a request only to pause or cancel an existing task, resolve and focus its original record without resuming, reopening or creating a replacement. Follow the owning Skill's lifecycle-only stop branch and shared state-transition protocol. Do not reopen Completed work merely to pause it, or bypass Blocked conditions. A pause is successful only after the saved Paused state and recovery checkpoint have been read back and checked. Stopping Agent execution or returning to Pending is not a saved pause. Preserve unresolved review obligations and existing authorization holds; stopping does not accept or change the implementation Target.

The shared state-transition protocol owns the full transition table; task Skills own the commands and recovery details. Keep the current allowed In Progress to Pending transition for actual waiting, never as a substitute for pause. Task state, review-gate state and model execution state are separate.

## Persistent Topics

When the user names a persistent maintenance Topic or the owning task has an explicit Topic binding, load `task-topic` for shared specification and association rules. Topic is an optional context/ownership layer, not a fourth execution family: select task-plan, task-execute or task-queue from the current authorized outcome as usual. Standalone tasks remain fully supported. Topic may span implementation, improvement, bug fixes and bounded reviews over time; it is not restricted to multi-platform delivery.

Use only the alignment protocol's narrow selected-Topic read before forming a Target; substantive work still waits for alignment. Membership, lifecycle state and shared specifications never grant execution authorization. Resume against the adopted and current specification, resolve material changes before dependent work, and preserve existing evidence/review gates. Keep Topic for shared current requirements and Task Summary for task-owned component changes. Completing members does not close the Topic; archival is explicit. Do not turn Topic membership into automatic Queue ordering, parallel delegation, cross-workspace write permission or cached task status.

## Task Confirmation Preference

Use the runtime-resolved confirmation mode, defaulting to `confirm`. The shared Task Target protocol owns resolution and detailed exceptions. A configuration error falls back to confirmation with a diagnostic; never reuse stale autonomy or change settings to avoid a gate.

In `solo` (SOLO), display the complete Task Target and immediately work toward the user's final result without second-confirmation grading. Resolve in-scope operational choices from evidence and bounded defaults. Skip framework/SOP confirmation-only pauses, including publication/deployment, posts/replies and batch confirmation, even if labeled Safety Confirmation: announce action/object/consequence and continue. An SOP's generic instruction to ask is not an explicit user pause.

SOLO does not grant unlimited authority or user acceptance. Retain the user's actual pause/check-first instructions, scope, host/tool approvals, higher-priority safety constraints and substantive safeguards. If a required fact or permission cannot be established, complete unaffected work and report the concrete blocker rather than inventing it or asking a generic confirmation. Keep task records, required review and final verification. Querying/changing mode alone never resumes an old batch.

## Task Target

When a Task workflow applies, activate and focus its owning record before task-direct exploration or requested deliverable changes. Lifecycle writes needed for activation and alignment may happen first, but they never authorize execution. For lifecycle-only stop requests, focus the original record while preserving its state and use the narrow stop branch above; do not run execution startup.

Apply the selected task-family Skill, including its required Task Target alignment gate, before substantive work. Only the main interaction owner handles user-facing alignment and independent safety gates.

In `confirm`, equivalent exploration-only work may inspect, research, analyze and plan without a Target confirmation; retain its owning record, scope checks, blocking user decisions and explicit check-first instructions. A request to investigate and fix remains implementation work. Before moving from exploration into implementation, require execution authorization and apply the normal Target gate; exploration never creates accepted-target evidence. The shared protocol owns eligibility and transition details.

For a new or materially revised non-trivial Target outside that exemption, display the complete intended outcome, completion conditions and necessary boundaries, then end the turn and wait for the user to check that understanding. SOLO follows its separate execution path above. A clear request or complete authorization coverage is not user acceptance of the Agent's Target. Do not repeat confirmation when the previously displayed Target has recoverable user acceptance and remains unchanged and applicable; retain mandatory workflow holds and explicit user-requested checks. Repository facts and unaccepted Agent summaries are not authorization or acceptance. Delegated work covered by the current aligned Plan inherits its bounded scope; missing coverage, material changes, user decisions, or safety boundaries return to the main session.

After alignment, continue independently within the accepted outcome and boundaries.

## Unified Data Ownership

CSL Agent Kit-owned persistent data belongs under the workspace `.csl-agent-kit/` or the user data root (`CSL_AGENT_KIT_HOME`, default `~/.csl-agent-kit/`). Package source, bundled resources and host-required discovery entries stay in their native locations. Follow the authoritative storage specification and the owning Skill's transition gate: a new target path is not proof that installed readers and writers support it. Preserve the existing runtime workflow until verified cutover; never dual-write or silently migrate legacy projects. Explicit old-project migration belongs to `agent-migration`, not routine task activation.

## Task Record Ownership

The canonical task owns the current outcome, scope, plan, decisions, progress, evidence, and completion state. Rules, SOPs, and Topics retain their own authoritative requirements. Keep task-owned progress in its record and recheck actual artifacts after resume. Detailed record and recovery contracts belong to task-execute.
