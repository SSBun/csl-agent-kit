# Embedded Guard contract

Use `guard_manage` in the current persistent Pi session. Pass `action`, the full `guardId` when applicable and a JSON string in `config` for creation or changes. No action grants new permissions. Keep the user's task, timing, scope and stop conditions intact.

## Create

Use `list` first. Supply a clear `goal` and `instruction` for each batch. Preserve a user-specified `name`. Otherwise choose a stable two- or three-word English name when composing the plan, preferably within 24 terminal columns. Identify the main object or activity, e.g. `Issue Audit`. Keep details in the goal and instruction. If no useful short name fits, omit it to use the session task number or `Scheduled Task`. Never request separate inference to name or refresh a plan. The status row shortens names for display and uses a short Guard ID to distinguish collisions. Choose exactly one verification source.

- `taskId` binds a canonical task in the current workspace. Keep the task focused. Before binding an active task, check `required`. If it is not true, use the Task workflow's `require-review` operation with the current version to lock independent review. Completion requires verified results, a passed independent review and unchanged evidence. Do not replace business acceptance with a tool count.
- `tool` counts successful calls to that named tool. Use `match` for exact string input fields and `minimum` for the number of successful calls per batch (1–100). Use this only if successful calls themselves are the agreed result. Distinct calls do not prove distinct external effects. Never use a generic shell, click or send receipt to claim a downstream result.

Example configuration before serialization:

```json
{
  "name": "Read project status",
  "goal": "Read the status file three times",
  "instruction": "Read status.txt once and report its current contents.",
  "tool": "read",
  "match": { "path": "status.txt" },
  "rounds": 3,
  "schedule": { "intervalSeconds": 600 }
}
```

`rounds` limits settled batches. Omit it only when the user intends an open schedule or a task-bound stopping condition. `durationSeconds` limits the time for new dispatches from creation. A duration limit does not guarantee success. Use `noProgressLimit` from 1 to 10, default 3. The controller counts missing progress separately from completed batches.

The default interval is 300 seconds. Disclose it when used. Intervals range from 10 seconds to 365 days after settlement. Calendar schedules use five numeric cron fields and an IANA zone, for example `{"cron":"0 9 * * 1-5","timeZone":"Asia/Shanghai"}`. Calendar and interval settings are exclusive. `startNow` defaults to true for intervals and false for calendar schedules. Do not silently replace an unsupported schedule.

## Control

- `list` returns current plans and legacy IDs. `inspect` shows a saved plan, status, timing and recent attempts. `open` requests the Pi panel. It does not start work.
- `pause` and `stop` prevent new dispatches. They cannot undo work already in the main session. `resume` needs an explicit request for a paused or blocked plan. `restart` only resets an exhausted retry budget. `delete` archives a terminal plan only on explicit request.
- `schedule` takes a schedule object directly. It does not resume a paused plan. `configure` accepts a patch only on a paused plan before execution. For later scope changes, stop and reconcile first. Create a new plan only for explicitly authorized remaining work.
- Do not retry an uncertain mutation. Read the latest state. If any delivery is `unknown`, automatic dispatch is held. Never reissue uncertain writes. Check existing evidence without revisiting or changing the target unless authorized.
- `guard_record_progress` accepts `evidence` as a short note and optional `blocked` and `wakeId`. Notes and self-reported completion never count as proof. Set `blocked` for authorization holds or unresolved effects.

The main session must stay open. Waiting schedules can resume when that same session reopens. An interrupted pending delivery remains uncertain. Legacy definitions are retained without automatic conversion. Do not start legacy workers or remove owner locks.
