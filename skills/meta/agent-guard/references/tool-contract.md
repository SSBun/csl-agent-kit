# Mission management

Pass `action` and an optional JSON string in `config` to `guard_manage`. The session must remain open to dispatch. Only the same persistent session can resume its checkpoint. No operation grants additional authority.

## Create

Call `current` and require an empty slot. Use `create` with a full configuration. Always supply `mode`, `name` and `instructions`.

- `goal` requires the focused `taskId`, original `goal` and 1–32 distinct `criteria`. Lock independent Task review with `require-review` if needed. The default check interval is 300 seconds. Disclose defaults. A fresh read-only evaluator checks each criterion at milestones and final completion. Resolve verified gaps in scope. An already completed Task may reopen for repair. A focus change defers dispatch. Inspect in chat after a restart to restore evaluator context. A failed assessment cannot pass.
- `loop` requires a schedule and standalone instructions for one run. Each run owns a new Task. Retries reuse it. Completion and cancellation each count once toward `runLimit`. Cancellation raises a warning. Later runs remain scheduled. Omit the limit only for open schedules. Closure does not prove an external result. Verify it within the Task.

Example Loop configuration before serialization

```json
{"mode":"loop","name":"Status checks","instructions":"Read status.txt once and report the contents.","schedule":{"intervalSeconds":600},"runLimit":3}
```

Use `schedule` with `intervalSeconds` (10 to 31536000) or five numeric cron fields and an IANA zone such as `{"cron":"0 9 * * 1-5","timeZone":"Asia/Shanghai"}`. `startNow` defaults to true for intervals and false for cron. Loop `cadence` defaults to `rate` with `missed` set to `coalesce` or `skip`. For intervals after closure use `delay` and omit `missed`. `durationSeconds` limits new dispatches from creation. `noProgressLimit` is 1–10, default 3.

## Manage

Read `current` before changes. Copy its `missionId` and `revision` into every mutation except creation. Re-read after conflicts. Never replay uncertain operations.

- `history` and `inspect` accept `offset` and `limit` for older entries. Inspect an archive by `missionId`, or add `evaluation` (one-based) for a specific assessment.
- `update` takes `patch` with name, schedule, durationSeconds or noProgressLimit. Loop also accepts runLimit and instructions for future runs. Never silently change mode, bound Task or acceptance criteria. Updates do not resume the mission.
- `pause` and `stop` prevent dispatch. Stop cannot undo external work. It leaves uncertain attempts held for reconciliation. If the user requests replacement, report any hold or creation failure.
- `reconcile` only after explicit direction and independent verification of all effects. Include `runId`, `attemptId`, `taskId` from `unresolved`, the current `taskVersion` and nonempty `evidence`. Do not send again. Reconciliation completes a requested stop or leaves the mission paused.
- `resume` only on user direction after resolving Task holds. Set `resetRetries` true only for explicit retry budget reset. Never lower acceptance requirements.
- During automatic execution `guard_record_progress` accepts `evidence` and optional `blocked`. Notes cannot prove completion.

## Loop registration

A Loop reserves its run ID and Task ID before waking the Main Agent. For an unregistered run, read prerequisites and call `guard_register_task` with a JSON `plan` containing ordered steps or a graph and optional `required`. Use explicit tracking on every local node. Empty steps require `atomicReason`. The host binds the target, registers and starts the Task. Focus the returned ID before work. Resume registered runs without another registration. Goal always binds an existing Task.
