# Task State Transitions

The shared core owns state writes and mechanical gates; the Agent checks intent, current conditions, and evidence. States never grant execution authorization or replace alignment, review, or verification. Confirmation mode does not change lifecycle semantics.

## States

| State | Meaning |
| --- | --- |
| Pending | Waiting to start/execute, including an implementation-ready plan; not a saved pause. |
| In Progress | Actively working on the outcome. |
| In Review | Performing a required review. |
| Paused | Intentional interruption with a saved recovery checkpoint. |
| Blocked | A concrete obstacle with an observable recovery condition. |
| Cancelled | Explicitly stopped, with records retained. |
| Completed | Targets, evidence, review, and final verification satisfy all gates. |

Review values Required, Skipped, Passed, and historical Approved are separate fields, not task states. There is no Suspended state. In task context, pause/suspend/stash/put aside/continue later indicate Paused; Git stash, process suspension, waiting for a reply, and Target confirmation are different operations.

## Allowed Changes

| From | To | Entry and condition |
| --- | --- | --- |
| Creation | Pending | create with a valid Target. |
| Pending | In Progress | resume under alignment and authorization. |
| Pending | Blocked / Cancelled / Paused | Block first / cancel / pause with checkpoint. |
| In Progress | Pending | status pending for actual waiting, never as a substitute for pause. |
| In Progress | In Review | Required review, current Topic and other applicable gates. |
| In Progress | Blocked / Cancelled / Paused | Block first / cancel / pause with checkpoint. |
| In Progress | Completed | complete/finalize only with an eligible R0/R1 exemption or documented automatic R2 no-subagent skip, and no review obligation. |
| In Review | In Progress | Remediation; terminal review and Verification become invalid. |
| In Review | Blocked / Cancelled / Paused | Preserve unresolved review obligations; checkpoint for pause. |
| In Review | Completed | Passed or applicable historical Approved and every other gate. |
| Blocked | In Progress / Cancelled | resume after checking the unblock condition / explicit cancel. |
| Paused | In Progress / Cancelled | resume and reconcile checkpoint/reality / explicit cancel. |
| Cancelled | In Progress | resume only on an explicit request. |
| Completed | In Progress | reopen only for the same corrected/completed/re-verified outcome; activate its parent first when applicable. |

These expand to 21 distinct transitions plus creation. Repeated same-state writes are not new transitions. Generic status cannot enter Paused or Completed. Complete/finalize are the only completion entries.

Completion requires every Target and per-Target Result, current assessment, permitted review terminal, passed final Verification, no active Block/ledger, valid Topic conditions, and all Queue children Completed. The [automatic R2 capability check](task-review-grading.md#automatic-r2-review-capability) is the only R2 skip route. Pause/resume do not clear Required or unresolved findings.

## Stop-Only Requests

Resolve, read, and focus the original record without state change or execution startup. Do not resume/reopen merely to stop, create another task/Target, or continue implementation/verification to fill progress. Preserve pending alignment, authorization, safety, and review holds. Save only actual stopping-point facts.

Read [Pause and Resume](../../../task-execute/references/pause-resume.md) for name resolution, checkpoint fields, transfer requirements, and read-back. Pending/In Progress/In Review may pause. Already Paused only reports its existing checkpoint; Blocked retains its obstacle; Cancelled stays stopped; Completed is not reopened solely for pause. Cancel follows the table and preserves material unresolved facts.

Report pause success only after reading Paused status, all current checkpoint fields, and index consistency against the actual stopping point. On failure inspect committed effects and disclose unsaved scope. Merely stopping the Agent or returning Pending is not a saved pause.

Pause/resume invalidate assessment and Verification while retaining review obligations. Record portability does not prove artifact synchronization. Queue stops at its first unfinished child; Paused/Blocked/Cancelled never means skip. Pausing a parent does not stop children or running Agents automatically.

## Runtime Boundary

`suspend` and `stash` are CLI aliases for pause with the same checkpoint; they do not suspend processes or run Git stash. Suspended/stashed state values are rejected.

Updated source, successful Hook output, current-session loading, and real Agent behavior are different observations. Never restart services, stop other tasks, migrate data, or change confirmation mode merely to refresh this documentation.
