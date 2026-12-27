# Embedded Guard contract

Use `guard_manage` in the current persistent Pi session. Pass `action`, the full `guardId` when applicable and a JSON string in `config` for creation or changes. No action grants new permissions. Keep the user's task, timing, scope and stop conditions intact.

## Create

Use `list` first. Supply a clear `goal` and `instruction` for each batch. Preserve a user-specified `name`. Otherwise choose a stable two- or three-word English name when composing the plan, preferably within 24 terminal columns. Identify the main object or activity, e.g. `Issue Audit`. Keep details in the goal and instruction. If no useful short name fits, omit it to use the session task number or `Scheduled Task`. Never request separate inference to name or refresh a plan. The status row shortens names for display and uses a short Guard ID to distinguish collisions. Choose the mode from the user's requested outcome. Keep the original goal and constraints independent of the execution plan.

- Use `mode: "goal"` to converge on one objective. Provide distinct `criteria` strings and a focused `taskId` with independent review locked. At milestones and final completion a fresh `evaluator` checks each criterion against task evidence and authorized read-only project files. It reports all known gaps together. Missing evidence cannot pass. Record observable results before yielding. Repair all reported gaps within the original scope. A completed task can reopen for repair. A provider failure or invalid report blocks acceptance. After a session restart, use `guard_manage` from chat to restore the tool context and resume a blocked evaluation. Inspect an accepted assessment by passing `action: "inspect"`, the Guard ID and `config` containing `{"evaluation":1}` (one-based).
- Use `mode: "loop"` for recurring work. Supply `criteria`, an explicit `schedule` and an `instruction` for one standalone task. Include essential business constraints and evidence requirements. Keep timers and future tasks out of the instruction. The controller creates and starts a separate Task per round. Preserve its `delivery` target and exact criteria when planning steps. Only full task acceptance increments `rounds`. Omit `rounds` for an open schedule. Use `cadence: "rate"` (default) for fixed anchors, `"delay"` for intervals after completion. Missed windows use `missed: "coalesce"` or `"skip"`.
- For external messages or publications, require a dedicated `tool` that delivers once and returns a unique string `details.deliveryId`. Use `match` to restrict the destination and `minimumDeliverySeconds` when needed. Only this tool is metered. Do not substitute a browser, generic shell or another channel. If no such tool exists, explain the limitation. A receipt does not prove downstream acceptance. Preserve the operation and verify it in the Task. For an interrupted `unknown` loop, only after independent reconciliation, original Task completion and a direct user request, use `resolve` with JSON `taskId` and verified `receipt`. This never retries delivery. Unverified results must stay on hold.

Existing plans without `mode` retain these legacy verification sources.

- `taskId` binds a canonical task in the current workspace. Keep the task focused. Before binding an active task, check `required`. If it is not true, use the Task workflow's `require-review` operation with the current version to lock independent review. Completion requires verified results, a passed independent review and unchanged evidence. Do not replace business acceptance with a tool count.
- `tool` counts successful calls to that named tool. Use `match` for exact string input fields and `minimum` for the number of successful calls per batch (1–100). Use this only if successful calls themselves are the agreed result. Distinct calls do not prove distinct external effects. Never use a generic shell, click or send receipt to claim a downstream result.

Legacy example before serialization:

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

The default interval is 300 seconds. Disclose it when used. Intervals range from 10 seconds to 365 days. Legacy intervals start after settlement. Calendar schedules use five numeric cron fields and an IANA zone, for example `{"cron":"0 9 * * 1-5","timeZone":"Asia/Shanghai"}`. Calendar and interval settings are exclusive. `startNow` defaults to true for intervals and false for calendar schedules. Do not silently replace an unsupported schedule.

## Control

- `list` returns current plans and legacy IDs. `inspect` shows a saved plan, status, timing and recent attempts. `open` requests the Pi panel. It does not start work.
- `pause` and `stop` prevent new dispatches. They cannot undo work already in the main session. `resume` needs an explicit request for a paused or blocked plan. `restart` only resets an exhausted retry budget. `delete` archives a terminal plan only on explicit request.
- `schedule` takes a schedule object directly. It does not resume a paused plan. `configure` accepts a patch only on a paused plan before execution. For later scope changes, stop and reconcile first. Create a new plan only for explicitly authorized remaining work.
- Do not retry an uncertain mutation. Read the latest state. If any delivery is `unknown`, automatic dispatch is held. Never reissue uncertain writes. Check existing evidence without revisiting or changing the target unless authorized.
- For an interrupted Goal or an interrupted Loop without a delivery reservation, check the original Task and independently reconcile all possible effects. Only after explicit user direction use `resolve` with `outcome: "reconciled"`, `taskId`, the exact interrupted `attempt` and nonempty `evidence`. The plan stays paused until explicit resume. A completed Goal task receives a fresh assessment before any repair.
- For a failed delivery, first verify independently that the operation has terminated and the provider confirms no delivery. A timeout or missing receipt is insufficient. Only on a direct request, use `resolve` with `outcome: "not_sent"`, the exact `taskId`, `callId` (the reservation), `attempt` and nonempty query `evidence`. A stopped plan stays stopped. Otherwise resume separately after checking the paused plan. An expired open fixed-rate window is recorded as missed. A bounded plan retains the same task.
- `guard_record_progress` accepts `evidence` as a short note and optional `blocked` and `wakeId`. Notes and self-reported completion never count as proof. Set `blocked` for authorization holds or unresolved effects.

The main session must stay open. Waiting schedules can resume when that same session reopens. An interrupted pending delivery remains uncertain. Legacy definitions are retained without automatic conversion. Do not start legacy workers or remove owner locks.
