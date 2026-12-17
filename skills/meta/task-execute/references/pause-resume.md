# Pause and Resume

Read [Task State Transitions](../../task-core-lib/shared/protocols/task-state-transitions.md) before state writes. Paused saves an intentional interruption; Blocked records an actual obstacle; Cancelled stops the task. None means Completed or grants execution permission.

## Resolve the Original Task

A user may supply a name rather than an ID. Use `find "name or keywords" --json` read-only. A unique full title can resolve directly; partial names require candidate selection even with one match. Matching normalizes Unicode NFKC, whitespace, and case, without spelling or semantic guesses. Exact ID takes precedence over a matching title.

For duplicate titles, show numbered candidates with title, status, statusAt, and ID; let the user select without copying IDs. Recheck if candidates change. A missing exact title does not authorize creating a task or selecting a similar name. State the workspace searched; do not scan other projects. Name/read failures are errors, never proof of absence. Use the verified focused record for "current task"; otherwise resolve or ask. The CLI reads titles first and parses matching records, so unrelated invalid records do not authorize discarding a matching failure.

Keep the resolved original ID for focus and lifecycle operations. Selection never bypasses recovery, authorization, or review gates.

## Stop-Only Requests

For a request only to pause/cancel, read and focus the original record without resume/reopen or a replacement Target. Save only actual progress and recovery facts; do not continue implementation or checks to manufacture progress. Preserve pending alignment, safety, authorization, review, and finding obligations.

| Current state | Pause-only action |
| --- | --- |
| Pending, In Progress, In Review | Save the current checkpoint and pause. |
| Paused | Read back and report the existing checkpoint/time; do not manufacture a new stopping point. |
| Blocked | Keep Blocked and its actual unblock condition; optionally record that the user wants no further work. |
| Cancelled | Keep stopped; pause does not authorize resuming first. |
| Completed | Report completed; do not reopen merely to pause. |

For cancellation, preserve material blockers and unresolved facts, then use `cancel <id>` under the allowed transitions. Cancellation never proves an obstacle resolved. An implementation-and-then-pause request still uses normal implementation alignment.

## Save a Pause

In task-management context, pause/suspend/stash/put aside/continue later mean Paused. Pending or stopping model execution cannot substitute. These commands do not perform Git stash or process suspension.

1. Check the actual stopping point. Save material unrecorded facts in Execution Log and update current Plan/Decisions/evidence. Label implemented but unchecked work unverified.
2. Prepare a temporary JSON input with all eight nonempty string fields below. State "none" when absent and "unknown" with a check method when uncertain. Do not reuse example text as progress.
3. Run `pause <id-or-full-title> --input <checkpoint.json>`, then `check <id>`.
4. Run `show <id> --json`; compare Paused status and every resumeContext value with this stopping point/input. Check index consistency before reporting success. On error inspect actual writes and disclose unsaved scope; a command attempt or checkpoint presence is insufficient.
5. Remove the temporary input only after successful read-back, unless it is a requested deliverable. The record's Resume Context is the current checkpoint.

```json
{
  "progress": "Actual stopping point, completed actions, and unfinished operations.",
  "results": "Partial artifacts and evidence, using portable relative links or stable IDs.",
  "verification": "Checks performed, results, unrun checks, and limits.",
  "remaining": "Remaining work, known issues, and unknown external outcomes to verify.",
  "decisions": "Settled constraints, user decisions, and relevant authority.",
  "nextAction": "First concrete action on resume and its prerequisites.",
  "dependencies": "Repository/version/content identity, owned dirty files, tools, resources, and permissions.",
  "transfer": "Records, artifacts, dirty/untracked work, and dependencies needed on another machine; what is transferred or missing."
}
```

`suspend` and `stash` alias pause with the same required input and write Paused. Generic status cannot enter Paused; suspended/stashed are not state values. The CLI validates `task-resume-context/v1` structure, not progress semantics, file presence, transfer, or authorization. JSON string escaping keeps field content out of record structure.

Pause and resume invalidate assessment/Verification while preserving Required review and unresolved findings. A new checkpoint requires an explicit resume, normal reconciliation, and a later pause request; never resume automatically to pause again.

## Resume

For an explicit resume, read Target, Scope, Plan, Decisions, full Execution Log, Result, checkpoint, applicable Block, and review evidence. Use [task-execute](../SKILL.md) for activation/alignment. Check repository identity, current bytes/version, partial artifacts, dependencies, permissions, and external outcomes before dependent work. Unknown action results must be checked before retrying; no log is not proof of no action.

Activation only changes lifecycle state; it does not restore files or grant permission. Recover applicable user acceptance under the alignment protocol. Missing necessary code, credentials, resources, or permissions require a concrete Block, while independent authorized diagnosis may continue. Preserve the prior checkpoint as its dated historical stopping point; current Plan/log/evidence and reality determine progress until the next pause replaces it.

## Transfer and Queue Boundaries

A portable task record is not proof that code or artifacts were synchronized. Obtain the active record/index, required artifacts, Topic and pinned specification if any, code/version, and dirty/untracked work. Use repository-relative paths and identities. Describe external resources, old-machine locations, and how to obtain them; never transfer credentials or create commits, patches, uploads, or migration roots merely to imply recovery.

Check actual new-machine contents before refreshing environment-bound evidence. Old checks prove only old observations. Disclose missing transfers; do not promise a complete trace after interruption.

Queue pause does not recursively change children or stop running subagents. First settle actual writers and unknown external operations; save separate checkpoints for each actually paused child and the parent. Resume at the first unfinished child returned by `next`; never skip Paused, Blocked, or Cancelled children. Switching independent tasks does not create a Queue relationship. Preserve any [historical review obligation](review-loop.md#historical-gates).
