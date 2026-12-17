---
name: task-queue
description: Run multiple independently acceptable outcomes as one Queue parent with ordered canonical children, sequential execution, stop conditions, and an integration gate. Use for autonomous ordered multi-task execution. Exclude one task and planning-only work.
---

# Task Queue

Coordinate canonical tasks through the host's existing tools. Never launch nested host CLIs, daemons, or unattended supervisors. Resolve the collection root as this directory's parent and use `node <collection-root>/task-core-lib/shared/scripts/csl-tasks.js --workspace <workspace> <command>`.

Before forming, presenting, or accepting a Task Target, read [Task Target Alignment](../task-core-lib/shared/protocols/task-target-alignment.md) in full. Reload after resume/compaction when absent; missing authority blocks substantive work. The shared protocol owns all Task Target alignment semantics. The parent's conversational Target is the integrated outcome and observable acceptance conditions.

Read [Task Entry Guidance](../task-core-lib/shared/protocols/task-entry-guidance.md) at entry. For lifecycle-only requests, read its Task State Semantics section. Read [State Transitions](../task-core-lib/shared/protocols/task-state-transitions.md) before lifecycle writes and [Record Contract](../task-execute/references/record-contract.md) before record edits. Keep parent/children at the same active storage root; do not migrate, dual-write, or split roots. Pause/cancel-only requests use [Pause and Resume](../task-execute/references/pause-resume.md) without startup or automatic child resume.

## Build the Task Graph

1. Read only the task index and plausible owning records. Create/resume one parent as soon as a concrete multi-task outcome exists: `create <id> --title <title> --kind queue --target "T1: <integration result>"`, then resume. Immediately emit real `task_focus(<id>)` when available; disclose binding failure.
2. Align before decomposition, task-directed sources, clarification, or delegation. Before alignment only create/resume/focus/sync/check bootstrap writes are permitted. Investigation-and-execution is implementation. Planning-only work uses task-plan, or task-execute for a bounded investigation; it does not create an execution Queue.
3. Read [Task Engineering Guidance](../task-core-lib/shared/protocols/task-engineering-guidance.md). Inspect sources and apply [Capability Preflight](../task-execute/SKILL.md#capability-preflight) to shared prerequisites and obvious child dependencies. Recheck when a child's scope/tools differ. Resolve only actual blocking user decisions.
4. Create a child only for an independently acceptable or independently blocked outcome. Parent, child, and sibling titles must be distinct after normalization. Each child has observable Targets and the full task-execute lifecycle.
5. `link <parent-id> <child-id>` in execution order. The core owns reciprocal links and rejects cycles, multiple parents, and same-Queue title collisions. Reopen Completed children before relationship changes; identical reciprocal links are no-ops preserving evidence.
6. Keep parent Scope and Plan current. Plan names every child ID in execution order and its dependency, providing the delegation source. Sync/check each touched record. Do not duplicate child Targets, Results, status, or history in the parent.

Use [Artifacts](../task-execute/references/artifacts.md) independently per owning record. Under the [Execution Log contract](../task-execute/references/record-contract.md#execution-log), parent entries record coordination/dependency/integration facts; child discoveries and execution results stay in that child's log. Link relevant entries instead of copying them.

## Sequential Execution

1. Require parent In Progress, then use `next <parent-id>` for the first unfinished child. Ordered children are the only resume cursor. Paused/Blocked/Cancelled children stop automatic progression; require explicit continuation and actual recovery conditions before resume.
2. Resume and run that child under [task-execute](../task-execute/SKILL.md), including evidence, classification, required review, final verification, and completion. The current aligned parent Plan delegates its bounded scope; no redundant child checkpoint. A subagent needs main task ID, owning child ID, exact result/conditions, and scope/boundaries.
3. Call next only after the child completes. Stop on a blocked/paused/cancelled child, failed verification, necessary user decision, independent safety boundary, or material child-distribution change. Return to the owner for applicable realignment; never skip ahead or ask the user from a delegated child.

On resume read parent/active-child Plan, full log, checkpoint, evidence, and Block, and reconcile reality. Log order does not select a child. Reopening a completed child requires an active parent and invalidates parent assessment, terminal review, and Verification; an In Review parent returns to In Progress. Repeat integration after re-completion.

Cancellation does not implicitly stop/delete children. Pausing the parent neither pauses children nor stops running Agents: settle actual writers and save a checkpoint for each actually paused record. Cross-machine resume must identify missing code/artifacts/dependencies, not merely a portable record.

## Optional Topic

Use [task-topic](../task-topic/SKILL.md) independently for each explicitly associated parent/child. Do not infer inherited membership, silently reassign tasks, order all Topic members, or allow cross-workspace Queue links. Check each adopted/current revision and the parent's own binding against accepted integration requirements. Completing the Queue does not archive a Topic.

## Parent Final Gate

Completed children do not prove integration. After next returns no child, read [Task Completion Guidance](../task-core-lib/shared/protocols/task-completion-guidance.md) before starting the owner self-check:

1. Verify parent integration Targets against the assembled deliverable. Finish parent log/Task Summary under the Record Contract; describe only parent-owned changes, or state none. Sync/check.
2. Record parent Result and observations from checking the integrated result. Sync/check, read [Review Grading](../task-core-lib/shared/protocols/task-review-grading.md), and `assess-review` the actual parent-owned result.
3. R0/R1 use Skipped only without explicit or existing review obligations. Apply the [automatic R2 capability check](../task-core-lib/shared/protocols/task-review-grading.md#automatic-r2-review-capability) separately for each child and parent before Required. Unless eligible for `no-subagent`, R2 or explicit ordinary review follows [Owner Review Loop](../task-execute/references/review-loop.md), Required to In Review to fresh task-review to Passed. Never downgrade after reviewer failure. Save each pass under that owning task's ID before terminal gates; apply its finding stall guard independently to each child/parent. A stall Blocks and stops progression.
4. After the final review-gate write, compare assessment/reviewed scope with the assembled content. Refresh self-check and required review on drift. Run authorized final integration checks, then `verify <parent-id> passed --evidence <observation>` only if they pass. Every review-gate/assessment write clears Verification; preliminary evidence is insufficient. Failed verification Blocks completion.
5. Compare the parent's evidence with final observations. `complete <parent-id>`, then `check <parent-id>` and `validate`. Unfinished children or missing parent evidence reject completion. Disclose material limits.

Historical Approved obligations use the execution skill's recovery contract, not a new approval route. Keep [evals/](evals/) aligned; never run tests without authorization.
