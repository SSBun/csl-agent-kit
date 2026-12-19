# Checkpoints

## Configure tracking

Set `tracking` on the local step in `create` or `revise`. Choose a mode based on the evidence available.

- Count comparable units with `{"mode":"count","unit":"records","total":1000}`. Omit `total` if unknown.
- Define verifiable stages with `{"mode":"milestone","milestones":[{"id":"sample","description":"Verify the pilot sample"}]}`.
- Record findings without a stable measure with `{"mode":"open","unit":"experiments"}`. The unit is optional.

Optional `everyUnits` and `everySeconds` accept positive integers. They describe a chosen cadence. The Agent submits checkpoints.

## Submit progress

Read `context task <id>` for the top-level `version`, `planRevision` and `checkpointGeneration`, and the active node ID. For an in-progress tracked local node, use `checkpoint task <id> -`. Map `version` to `expected` and `checkpointGeneration` to `generation`. Example count input follows.

```json
{
  "expected": 4, "planRevision": 1, "generation": 3,
  "nodeId": "batch", "checkpointId": "batch-01",
  "progress": {"completed": 37},
  "summary": "Verified 37 records",
  "evidence": {"observed": "Entries 1–37 checked", "path": "results/items.jsonl", "throughRecord": 37},
  "resume": "Check unresolved entries before continuing"
}
```

Report cumulative counts or `progress.milestoneIds` for reached milestones. Open tracking accepts `progress:{}`. Optional `metrics` contain `{label,value}` pairs. Optional `activity` describes current work. Elapsed time and activity alone do not establish progress.

## Reconcile and correct

- Retry a lost checkpoint response with the same ID and content. On conflict, reload context and reconcile. Give new checkpoints distinct IDs.
- To correct a quantity or total, supply fresh evidence and `correction:{"checkpointId":"<latest-checkpoint-id>","reason":"<observed reason>"}`.
- Use `checkpoints task <id>` for recent history. For filtered history, supply JSON with `nodeId`, `planRevision`, `generation`, `limit` and `before` (the preceding page's `nextBefore`). Check prior generations against the current plan before reusing evidence.
- In Pi, open Task History and press `C` for archived summaries, evidence and resume instructions. Use `[` and `]` to change pages and `Esc` to return.
