# Step progress

## Plan

Ask what can be verified before the step ends. Use one tracked step for a repeated operation with the same procedure and acceptance criteria. Ranges, batches, retries and per-item writes belong inside that step. Do not create extra steps for work already assigned to the host. Split only when objectives, dependencies or acceptance criteria change. Declare `tracking` on every local step and graph node. Use `{"mode":"none"}` only without observable intermediate results. Child references have no tracking.

- Comparable units, including scripted batches: `{"mode":"count","unit":"records","total":1000}`. Compute known totals from the data. Omit an unknown total and supply it when discovered.
- Distinct verifiable stages: `{"mode":"milestone","milestones":[{"id":"sample","description":"Verify the pilot sample"}]}`.
- Findings without a stable measure: `{"mode":"open"}`. A unit is optional.

Optional positive `everyUnits` and `everySeconds` describe the reporting cadence for the writer. The runtime does not poll your work.

## Report

For an active tracked local step use `progress task <id> -`. Include `planRevision`, `generation` (Task `progressGeneration`) and node `attempt` from the current context in every update. Example payloads before adding those fields are `{"nodeId":"batch","completed":37}` for a count, `{"nodeId":"checks","milestoneIds":["sample"]}` for stages or `{"nodeId":"investigate","summary":"Reproduced with two workers"}` for a finding. Counts and milestone IDs are cumulative. Exclude duplicates and unresolved work. Add `total` when it becomes known. Report the first verified result, meaningful batches and final count before completing the step.

Prefer the minimal payload. Optional fields are `summary`, `activity`, `metrics` (label/value pairs), `evidence` and `resume`. `evidence` accepts only `observed` (a string), `path` (a real workspace-relative file) and `throughRecord` (a positive integer with `path`). Put a short observation in `summary` when no durable file exists. Never invent evidence fields or file paths. Include durable evidence and restart instructions when needed, for example `{"nodeId":"batch","completed":37,"evidence":{"path":"results/items.jsonl","throughRecord":37},"resume":"Check pending records first"}`. Activity alone does not establish completion.

Use one writer per step. For generated Node scripts, resolve the package root and bind the writer before starting work. Call it after saving verified outcomes. Never append raw lines to the log.

```js
const { createProgressWriter } = require(packageRoot + '/bin/tasks/progress.js');
const report = createProgressWriter(workspace, taskId, 'batch');
// Inside the loop, after a verified batch:
report({ completed: verifiedCount });
```

For other background scripts, capture the plan revision, generation and active node attempt from `context task <id>` at launch and include it in each CLI update. Stop on stale inputs. After redispatch, reconcile prior progress and bind a new writer.

## Inspect and recover

- `context task <id>` returns `nodes[].progress`. Progress leaves the lifecycle version unchanged. Check context and durable results before retrying uncertain writes.
- `progress-history task <id>` returns `progress` newest first. Optional filters are `nodeId`, `planRevision`, `generation`, `limit` and `before` (the previous page's `nextBefore`). In Pi Task History use `C`, `[` and `]`, then `Esc`.
- To reduce a count, withdraw a milestone or change a known total, include fresh evidence and `correction` with the latest progress `seq` and a `reason`. Recheck prior runs against the current plan before reusing results.

## Finish

Report all known units or milestone IDs before completing a tracked step. Supply the final total for an initially unknown count. An empty discovery requires completed and total zero plus observed evidence. An open investigation may conclude without findings. Always submit the node result. On restart verify durable outcomes and explicitly report them for the new attempt. Old attempts cannot supply completion evidence.
