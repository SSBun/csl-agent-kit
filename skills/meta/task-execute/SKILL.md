---
name: task-execute
description: Execute or investigate one canonical workspace task for a concrete non-trivial outcome. Use for a task record, Task Target alignment, file changes, research, resume, pause, cancel, verify, complete, and the mandatory task-review remediation loop. Exclude planning-only handoffs, Queue coordination, and feedback-only reviews.
---

# Task Execute

Own one outcome through the host's existing tools. Never launch nested host CLIs, worker daemons, or unattended supervisors. Resolve the collection root as this directory's parent. Invoke the shared CLI as:

`node <collection-root>/task-core-lib/shared/scripts/csl-tasks.js --workspace <workspace> <command>`

## Read Before the Relevant Operation

| Operation | Required authority |
| --- | --- |
| Enter or resume a task | [Task Entry Guidance](../task-core-lib/shared/protocols/task-entry-guidance.md) |
| Prepare research, design, or edits after alignment | [Task Engineering Guidance](../task-core-lib/shared/protocols/task-engineering-guidance.md) |
| Begin owner self-check, review, or final verification | [Task Completion Guidance](../task-core-lib/shared/protocols/task-completion-guidance.md) |
| Form, present, or accept a Target | [Task Target Alignment](../task-core-lib/shared/protocols/task-target-alignment.md), in full |
| Change task state | [Task State Transitions](../task-core-lib/shared/protocols/task-state-transitions.md) |
| Create or edit a record | [Record Contract](references/record-contract.md) |
| Pause, cancel, or resume saved work | [Task State Semantics](../task-core-lib/shared/protocols/task-entry-guidance.md#task-state-semantics) and [Pause and Resume](references/pause-resume.md) |
| Save task-owned files | [Artifacts](references/artifacts.md) |
| Classify the actual result | [Review Grading](../task-core-lib/shared/protocols/task-review-grading.md) |
| Run or recover required review | [Owner Review Loop](references/review-loop.md) |

Do not read every reference at startup. Missing required authority blocks dependent work. Reload the alignment protocol after resume or compaction if absent from context. The shared protocol owns all Task Target alignment semantics.

## Ownership and Activation

Read only the task index and plausible owning records before activation. Create a record when a concrete outcome exists, before task-directed discussion, clarification, research, planning, or delegation. If no honest observable Target is possible, ask one focused question.

- New independent or ambiguous outcome: `create <id> --title <title> --kind task --target "T1: <observable condition>"`, then `resume <id>`.
- Existing unfinished outcome: `resume <id>` after checking its current state and recovery conditions.
- Completed outcome: `reopen <id>` only to correct, complete, or re-verify that same result; add the next Target ID.
- Explicit execution of an existing plan: resume that exact record. Planning alone is not implementation permission or accepted-target evidence.
- Delegated work: use the owner's named task and current scope packet; do not create another record or prompt the user.

Immediately emit the real host `task_focus(<id>)` call after create, resume, or reopen, when available. Do not merely describe the call. Disclose binding failure. Lifecycle bootstrap writes do not authorize deliverable edits.

For a request only to pause or cancel, resolve, read, and focus the original record without resuming or reopening it. Use the stop-only branch in Pause and Resume. Never create a replacement task.

## Execute

1. Apply the alignment protocol before substantive work. Equivalent exploration uses `continue_exploration`; implementation uses the normal checkpoint or valid unchanged-Target reuse. Only the main interaction owner handles user-facing gates.
2. Read current Scope, Target, Plan, Decisions, Execution Log, Result, and applicable recovery or Block facts. Recheck actual artifacts and unknown external outcomes before dependent work or retrying an action.
3. If explicitly Topic-bound, read [task-topic](../task-topic/SKILL.md), inspect `topic task <id>`, and resolve adopted/current specification differences before dependent implementation. Do not infer membership or detach to bypass stale evidence.
4. Apply Capability Preflight. Refine current result nodes and dependencies in Plan, then `sync <id>` and `check <id>` after direct record edits.
5. Execute within the aligned scope. Append significant findings, decisions, results, direction changes, and blockers promptly under the Record Contract. Save material facts before dependent work, stage changes, progress updates, or handoff; do not log every tool call.

## Capability Preflight

Check only capabilities the outcome requires. Confirm actual tool access, necessary resources, allowed verification, and their prerequisites before dependent edits. A Skill naming a tool does not establish availability. Reuse current evidence and authorization.

For automatic R2 review, apply [the capability check](../task-core-lib/shared/protocols/task-review-grading.md#automatic-r2-review-capability) before setting Required. If the host has no suitable subagent facility, record `no-subagent` after assessment and disclose the skip. Explicit and existing obligations still apply. For required review, confirm fresh dispatch, actual read-only tool restrictions, artifact access, and report persistence. A prompt alone does not establish isolation. Record missing prerequisites in Plan. Continue independent authorized work; Block when a necessary capability prevents the outcome, with an observable recovery condition. Never weaken checks, invent permission, or lower a risk grade to escape a blocker. For planning-only use, unavailable future execution tools do not Block an otherwise complete handoff.

## Completion

1. Finish the log and Task Summary. Compare the original request, revisions, Target, preserved boundaries, and actual task-owned changes. For each Target record the check, checked version, observed result, evidence, and limitations using `result <id> <Tn> --evidence <observation>`. Fix known failures or Block; do not mark an unproven Target complete.
2. Run `sync` and `check`. Read Review Grading and record `assess-review` against the actual content. R0/R1 may skip only without explicit or existing review obligations. R2 without the no-subagent exception and all explicit ordinary reviews use the Owner Review Loop; reviewer failure never permits downgrade or self-review substitution.
3. After the final review-gate write, compare current artifacts with the assessment and reviewed snapshot. Drift requires refreshed self-check, assessment, and any required fresh review. Run proportionate authorized final checks, then `verify <id> passed|failed --evidence <observation>`. Every assessment or review write clears Verification.
4. Compare final observations with the recorded evidence. A needed revision returns to the normal invalidation path. Confirm focus, then `complete <id>`, `check <id>`, and `validate`. No active Block, unresolved ledger, stale evidence, or unproven Target may remain.

For an In Progress R0/R1 result without review obligations, the [finalize procedure](references/finalize.md) combines supported evidence and completion in one write. It does not run checks or select a grade.

Never run unauthorized tests or report unperformed checks. Separate static evidence, runtime observations, and actual Agent behavior. Report material limits.

Maintainers keep [evals/](evals/) aligned. Historical compatibility is confined to the relevant recovery reference; it is not a new execution route.
