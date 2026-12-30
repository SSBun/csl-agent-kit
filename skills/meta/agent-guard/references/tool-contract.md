# Mission management

Call `guard_manage` from direct user chat. Pass `action` and an optional JSON string in `config`. Read `current` before a change. Only the same persistent parent can dispatch. A completed or stopped mission releases its slot.

## Create

Use `create` with `instructions`. Omit mode and name. Use `files` for read access and `writeFiles` for write or edit access. List only explicitly authorized workspace-relative files. Request both grants if the same file needs both. The host asks for access. Hidden paths, shell and arbitrary external tools are unavailable.

Goal requires a focused Task with required review.

```json
{"instructions":"Verify the report","taskId":"report","objective":{"scope":"mission","criteria":["The report includes totals"]}}
```

Loop creates one Task per run. Omit `taskId`.

```json
{"instructions":"Read status.txt","files":["status.txt"],"schedule":{"trigger":"run","interval":600000,"cadence":"delay","missed":"skip"},"limit":3}
```

For an aggregate target, add a mission objective to a Loop. For per-run acceptance, use objective scope `run`. For periodic checks on one Goal, add a schedule with trigger `check` and a `deadline` in Unix milliseconds. The deadline stops new dispatch. A positive `budget` bounds attempts without progress.

Intervals use milliseconds. `delay` starts from settlement. `rate` uses fixed times. Choose `skip` or `coalesce` for missed windows. The first interval is immediate. Replace interval and cadence with `cron` (five numeric fields) and `timeZone` (IANA) for the next matching minute.

## Manage

- `current` and `inspect` read the latest mission. `history` accepts an optional `before` revision.
- Use the latest `id` and `revision` for `pause`, `resume`, `stop`, `update` and `reconcile`. Recheck after every change.
- Update only a safely paused mission. Use `patch` with `budget`, `deadline`, `limit` or the full `schedule`. Preserve trigger, criteria, authority and Task binding.
- Verify unknown outcomes independently. Reconcile only with explicit confirmation and `patch` containing the exact `attempt` ID, `effect` (`applied` or `not-applied`) and nonempty `evidence`. Never retry a write to discover its outcome.

## Automatic work

Use `task_action` with `operation` and a JSON string `input` matching the Task CLI. For dispatch use `register` with a plan and tracking, or empty steps and `atomicReason`. The host assigns target `delivery` and starts the Task. Use `task_focus` on the assigned ID. For repair use `reopen`. Reload `context` for current versions. Preserve review obligations. Use `result`, a summary `note`, `assess`, independent review when required, `report` and `complete`. Never claim unavailable review without a real failed attempt. If authorization or evidence is missing, block the Task with a reason and report the limitation. Never change Guard during automatic work.
