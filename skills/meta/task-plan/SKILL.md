---
name: task-plan
description: Research and prepare an implementation-ready canonical task plan without changing the requested deliverable. Use for planning, investigation before implementation, requirement resolution, or a decisions-only handoff. Do not implement or autonomously execute multiple tasks.
---

# Task Plan

Produce an implementation-ready canonical record while keeping product code, requested documents, and configuration read-only. Task lifecycle records are permitted outputs; a separate findings/plan file needs an explicit request or necessary durable evidence.

Resolve the collection root as this directory's parent. Use `node <collection-root>/task-core-lib/shared/scripts/csl-tasks.js --workspace <workspace> <command>`. Before forming, presenting, or accepting a Task Target, read [Task Target Alignment](../task-core-lib/shared/protocols/task-target-alignment.md) in full. Reload after resume/compaction when absent. Missing authority blocks substantive work. The shared protocol owns all Task Target alignment semantics.

Read [Task Entry Guidance](../task-core-lib/shared/protocols/task-entry-guidance.md) at entry. For lifecycle-only requests, read its Task State Semantics section. Read [Record Contract](../task-execute/references/record-contract.md) before record edits and [State Transitions](../task-core-lib/shared/protocols/task-state-transitions.md) before lifecycle writes. Use the active storage root; never migrate, relocate, or dual-write during ordinary planning. For a pause/cancel-only request use [Pause and Resume](../task-execute/references/pause-resume.md), not execution startup.

## Workflow

1. Read only the newest task-index entries and plausible owning records. Create one Pending plan as soon as an outcome exists: `create <id> --title <title> --kind plan --target "T1: <observable result>"`. The Target describes eventual implementation, not merely a plan's existence; if the planning artifact is the only concrete outcome, target it honestly. Ask one focused question only if no honest Target is possible.
2. Immediately emit real `task_focus(<id>)` after create when available; disclose binding failure. Apply alignment before task-directed research, clarification, or planning. Before alignment only create/focus/sync/check bootstrap writes are permitted.
3. Equivalent planning is exploration: use continue_exploration with no generic Target confirmation block or wait. Retain scope checks, explicit user holds, real user decisions, and independent boundaries. This never supplies accepted-target evidence or implementation permission.
4. Read [Task Engineering Guidance](../task-core-lib/shared/protocols/task-engineering-guidance.md). Inspect relevant authoritative sources and settle acceptance conditions, boundaries, decisions, and verification needs. Apply [Capability Preflight](../task-execute/SKILL.md#capability-preflight) to planning needs. Missing future execution tools belong in the handoff; they do not Block an otherwise complete plan.
5. Ask one focused question only when a user-owned decision blocks a correct plan. Do not ask for facts the sources can establish. Refine Target, Scope, Decisions, and an ordered Plan of result nodes/dependencies, without speculative algorithms or an interview transcript.
6. Append meaningful discoveries and decision changes under the [Execution Log contract](../task-execute/references/record-contract.md#execution-log). Sync/check after direct edits. Material commitments re-enter alignment; in-scope exploration remains exempt from generic confirmation.
7. Return settled decisions, material constraints, unresolved necessary input, and the canonical path. Leave an implementation-ready handoff Pending. Block only when a necessary planning decision/evidence/capability remains unavailable, with Reason and observable Unblock when.

Use [Artifacts](../task-execute/references/artifacts.md) for a separately requested durable file; do not mirror the canonical record just to create another plan document. Update the record after saving an artifact so its generated directory link appears.

## Topic and Handoff

Load [task-topic](../task-topic/SKILL.md) only when explicitly selected or bound. Before alignment, read only the selected specification/scope and relevant task references. Bind planning with an explicit maintenance scope; state, digest, and adoption do not authorize implementation. Check adopted/current freshness before handoff. Product implementation later needs implementation mode, an Active current Topic, and actual execution authorization.

If interrupted, save current discoveries, partial artifacts, unresolved decisions, and next investigation through Pause and Resume. Pending means ready for later execution, not a saved interruption.

Do not record implementation Results, review, verification, or completion for an unimplemented Pending handoff. Planning-only lifecycle writes do not trigger the deliverable-change review loop. When the user requests execution, hand the exact record to [task-execute](../task-execute/SKILL.md). Reuse only complete, equivalent, recoverable accepted implementation semantics; otherwise apply its first implementation checkpoint. Acceptance of a planning Target alone never permits implementation.

If the user wants multiple independently acceptable outcomes executed automatically, route to task-queue rather than building its execution graph here.

## Completion Check

Confirm observable eventual Targets, settled or explicitly blocked material decisions, a current concise Plan, factual log entries, preserved read-only boundaries, and passing `check <id>`. [evals/](evals/) contains routing fixtures, not proof of executed Agent behavior.
