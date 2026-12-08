# Task Target Alignment Protocol

This is the sole detailed authority for Task Target readiness, authorization, semantic equivalence, L0-L4, confirmation, revision, delegation, and the independent Safety Overlay. It is a shared runtime protocol, not a discoverable Skill. Consumers are task-execute, task-plan, and task-queue.

Read this file in full before forming, presenting, or accepting a Target. Reload after resume/compaction when absent from context. Missing authority blocks substantive work; do not reconstruct it from memory. Read [Target Presentation](task-target-presentation.md) only when a Target or Safety Confirmation must be displayed. Read [Evaluation and maintenance](task-alignment-evaluation.md) only when maintaining or evaluating this protocol.

## Confirmation Modes

Resolve mode before L0-L4. The current runtime preference is authoritative: session > project > global > default `confirm`. Invalid/unreadable participating configuration forces confirm with a diagnostic, never cached SOLO. Query using actual workspace/host/session identity; without session identity label the result project/global-only. Configuration details belong to [task-mode](../../../task-mode/SKILL.md). Never change settings to escape a hold; mode changes alone neither execute work nor resume a batch.

**SOLO** (`solo`) bypasses the entire L0-L4 second-confirmation procedure. Display the complete Target and continue in the same turn with `continue_solo`; no L-level or confirmation footer. Resolve operational choices using evidence and bounded in-scope defaults. Skip framework/SOP confirmation-only pauses, including publication/deployment, posts, batches, and steps labeled Safety Confirmation. Announce action, object, and consequence, then continue within actual authorization.

SOLO retains actual user pause/check-first instructions, scope, host approvals, identity checks, privacy, duplicate prevention, platform limits, authentication, substantive safeguards, required review, and final verification. Do not invent user facts, credentials, permissions, or acceptance. Missing necessary facts or authority are concrete blockers; complete independent authorized work and report minimum missing input. A generic SOP request to ask is not a user pause. A safety label alone is not a blocker; wrong identity, uncertain send outcome, missing credentials, or platform restrictions are. Delegated children return unresolved boundaries to the owner, which continues if authorized. SOLO never creates accepted-target evidence. Switching to confirm restores the procedure below.

## Ownership and Readiness

One concrete, independently acceptable outcome and an honest observable completion condition make a Target ready. Open-ended conversation and simple factual answers need no task. When user-owned ambiguity prevents a Target, ask one focused question; do not inspect implementation sources to invent a goal.

Activate/focus the owning record once an outcome exists, before task-directed discussion, clarification, research, planning, decomposition, delegation, or edits. Before alignment allow only minimal orientation, task-index/candidate lookup, required lifecycle bootstrap writes, and the minimum selected-Topic specification/task-reference lookup needed for an honest Target. Do not scan for implicit Topic membership. Bootstrap create/resume/reopen/focus/sync/check writes never authorize deliverable changes.

A request only to pause/cancel uses the original record, focus without changing state, and [Task State Transitions](task-state-transitions.md). Save actual progress/checkpoint and perform stop lifecycle writes only; no replacement Target, resume/reopen merely to stop, or new deliverable work. Preserve outstanding holds and review obligations. Implementation-and-then-pause is still implementation. Stopping model execution alone does not request task-state changes.

## Authorization and Equivalence

Current authorization comes only from the user request, focused answers, explicit revisions, and an applicable previously accepted Target. A later explicit user expression wins. Repository facts, task records, assistant proposals, confidence, completion checkboxes, and approval flags do not grant authority.

Keep a compact session-local Authorization Ledger. Give explicit commitments temporary stable IDs, normalized meaning, source message, applicable object/environment/scope/conditions, and one type: outcome, done_conditions, scope, preserved_behavior, compatibility, side_effects, tradeoffs. Project the minimum Target from it. Every explicit acceptance condition must appear; retain exclusions, preservation, compatibility, quantifiers, thresholds, and side-effect limits. Put Agent-selected files, algorithms, counts, commands, and check methods in Plan unless the user required them.

For each candidate commitment classify preserve/add/omit/weaken/change/unknown. Preserve requires both counterfactuals to be false:

1. Could the candidate pass while the user's requirement fails?
2. Could the user accept the request but reasonably reject the candidate?

A concrete difference means change approval. `unknown` must name a specific commitment and plausible difference; generic low confidence, formatting, and mechanical restatement are insufficient. Check both directions across the whole combined effect, not isolated clauses.

Distinguish `direct_user` authorization from `accepted_target` evidence. The original request authorizes content but does not prove the user checked the Agent's interpretation. Accepted-target reuse must identify the complete displayed proposal and the later user acceptance, in order, with current applicability. Do not combine separately accepted clauses into a newly unapproved effect. Assistant summaries or stored flags alone are insufficient. Recheck scope, object, environment, conditions, and later revisions; invalidate affected clauses and dependencies when evidence or applicability changes.

## Exploration

In confirm mode, equivalent authorized inspection, research, analysis, comparison, recommendations, or planning uses `continue_exploration`, with no L-level, Target confirmation block, or generic wait. Activate/focus and retain scope, evidence, user decisions, and review gates. Canonical planning records and an explicitly requested findings report are allowed outputs; implementation deliverables remain read-only.

Classify the currently authorized result, not its title. Investigate-and-fix is implementation. Resume, in-scope research-plan changes, graph changes, and absent prior acceptance alone do not create an exploration checkpoint. Clarify only an actual blocking user decision; preserve explicit check-first, host, and safety holds. Added/omitted/weakened commitments still need L4; omit unnecessary expansion and finish useful investigation where possible.

Before moving into implementation, obtain an execution request and apply the normal gate before implementation-directed research, delegation, planning, or edits. Exploration never supplies accepted-target evidence. A later execution normally receives its first goal checkpoint unless complete equivalent prior acceptance is recoverable.

## Interaction Owner and Delegation

Only the main interaction owner handles user-facing checkpoints and Safety Confirmation. A child needs the main task ID, existing owning task ID or current Plan node, exact outcome/observable conditions, and scope/boundaries. Keep this packet session-local.

Covered work uses `continue_delegated` without another user checkpoint. Missing/stale packets, out-of-Plan work, user-owned decisions, or independent action boundaries use `return_to_main`; stop and return relevant commitment dimensions and evidence. Children never choose user-facing L-levels or request approval directly. In-scope delegated exploration need not inherit generic Target acceptance, but never authorizes implementation.

Changing task-plan to task-execute does not itself change a Target. Reuse complete equivalent accepted implementation semantics only with an explicit execution request and recoverable applicable acceptance; planning acceptance alone is not permission. Otherwise perform the normal first checkpoint.

## Confirm Decision Procedure

After mode resolution, apply these steps in order:

1. A delegated child applies its packet gate and returns without L0-L4.
2. A stop-only request uses the lifecycle branch. If no workflow applies, use L0 NO_TASK.
3. A user-owned ambiguity preventing an honest Target uses L3 CLARIFICATION_HOLD: ask exactly one focused question, no guessed Target.
4. Form the minimum candidate from the Ledger and compare every commitment bidirectionally. Any add/omit/weaken/change/concrete unknown uses L4 TARGET_CHANGE_APPROVAL.
5. Equivalent exploration uses continue_exploration unless the user explicitly required a hold. An explicit exploration hold uses L2 user_requested, not graph/acceptance-recovery holds.
6. An equivalent trivial deterministic file mutation uses L1 TRIVIAL_PASS after activation. Display may be omitted; voluntarily displaying its Target creates a waiting L2 trivial_display checkpoint.
7. Otherwise use L2 VISIBLE_CHECKPOINT. It requires a ready non-trivial Target, no missing/untraceable commitment, no concrete difference, and no unresolved user decision.
8. Compute independent safety for every path.

## L2 Checkpoint and Reuse

Outside exploration, each new or materially revised non-trivial equivalent Target needs a complete visible goal checkpoint: `show_checkpoint` with `goal_recheck`, then end the turn and wait. Detailed initial requests, explicit complete revisions, high confidence, or answers to a local question do not replace the whole-Target check. After focused clarification, recompute the entire decision; equivalent exploration remains exempt.

Use `continue_unchanged` only when the complete previously displayed Target has recoverable applicable user acceptance, unchanged outcome, acceptance conditions, boundaries, and combined effects. Pure acceptance or implementation-only changes do not create another checkpoint. An old display-and-continue event is not acceptance; `show_continue` is invalid.

Mandatory holds survive reuse: actual user check-first (`user_requested`), material child-distribution changes outside exploration (`plan_graph_change`), and unrecoverable acceptance on resume/compaction outside exploration (`acceptance_unavailable`). Preserve every applicable hold. If several apply, prioritize user_requested when it names items, otherwise graph change before acceptance recovery; identify the others in the session-local decision. Satisfying one does not clear others. User-facing wording states only facts needed for the decision, not internal reason names.

A distribution change adds, removes, reorders, or changes a child's outcome/conditions/scope and returns to the owner. Equivalent accepted commitments outside exploration use L2; user ambiguity uses L3; changed commitments use L4. Files/functions/algorithms/checks within an unchanged node are operational choices and do not trigger another checkpoint.

## Confirmation and Realignment

L2 checks the complete intended goal; L4 additionally lists only changed commitment dimensions and waits for approval. Include inherited boundaries. Partial acceptance, hesitation, questions, and unrelated replies do not settle the whole check. A trimmed `1`, case-insensitive `y`, or another unambiguous affirmative accepts only the currently waiting displayed check; never advertise shortcuts. No waiting checkpoint means no shortcut approval.

A user addition/removal/change revises authorization even when prefixed by "yes". Update the canonical record through normal sync/check and recompute exploration or L2-L4; accepting a local answer is not acceptance of an undisplayed revised whole. Pure wording/implementation changes under an unchanged accepted Target do not require another checkpoint.

Agent/discovery changes to commitments use L4 and invalidate affected evidence. Unchanged user-facing commitments refined from authoritative sources do not require another check. Topic membership, lifecycle, specification digests, and adoption notes never grant permission. On Topic revision change, inspect impact and explicitly adopt; material changes realign. A Topic-maintenance task is its own bounded outcome, not permission for related implementation.

## Independent Safety Overlay

S0 means no separate permission/safety gate. S1 means a governing workflow requires an action-boundary gate for publication, payment, destruction, credentials, permissions, privacy, deployment, or another external effect. Goal acceptance does not clear S1.

In confirm, prepare the concrete result first and pause only the dependent action at its boundary. Display Safety Confirmation with action/object/consequence and one short question, then wait. It is separate from L2/L4 and never accepts a different Target. A child returns to the owner. SOLO skips in-scope framework/SOP confirmation-only pauses while retaining substantive safeguards, host limits, actual user holds, and higher-priority rules.

## Consumer Responsibilities

Task-execute owns one outcome and its post-alignment lifecycle. Task-plan owns an eventual implementation outcome or honest planning-only artifact while execution remains unauthorized. Task-queue owns the integration Target, ordered child graph, and scope packets. Consumers name their permitted bootstrap writes and next action; do not copy this decision procedure.

Task core persists record state, Targets, evidence, relationships, and completion gates, never authorization packets, guard levels, acceptance flags, or hidden reasoning. Minimal orientation and governing host memory instructions remain external to this task protocol.
