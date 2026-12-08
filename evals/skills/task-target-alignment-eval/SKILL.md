---
name: task-target-alignment-eval
description: Maintain this repository's project-local Task Target alignment evaluations. Use in CSL Agent Kit for level and Safety cases, fresh-context model runs, scoring, and protocol comparisons.
---

# Task Target Alignment Eval

Operate this project-local suite without shared Skill distribution.

## Workspace Boundary

1. Resolve the workspace with `git rev-parse --show-toplevel`.
2. Read `<workspace>/evals/README.md`, `<workspace>/evals/task-target-alignment/README.md`, and the authoritative protocol at `<workspace>/skills/meta/task-core-lib/shared/protocols/task-target-alignment.md`.
3. Treat `<workspace>/evals/` as canonical. The `.agents/skills/task-target-alignment-eval` entry is discovery-only and must remain a relative symlink to this package.
4. Never copy this Skill into `<workspace>/skills/`, a global Skill directory, package manifests, or installer enumeration.

## Workflow

1. Run `node <workspace>/evals/scripts/check-project-evals.js`, then run the evaluator's `validate` command before relying on the suite.
2. For fixture work, keep stable ASCII case IDs, versioned schemas, provisional oracle labels, two-variant contrast scenarios, main/delegated session roles, Plan change classification, `allowedDecisions`, risk, commitment-difference dimensions, reason requirements, and Safety Overlay. The v6 `workType` describes the current authorized exploration or implementation scope; it never certifies candidate equivalence. Equivalent exploration uses `continue_exploration` with null level and no acceptance claim; retain blocking user decisions, scope differences, explicit holds and the implementation transition. `oracle.confirmation` separates `authorizedClauses` with source indexes from `confirmationItems` and `checkpointReason`. Authorization and goal-check items may overlap. Outside the exploration exemption, first and materially revised goals require `goal_recheck`; unchanged continuation needs accepted-Target evidence for every clause. `show_continue` is readable as a policy failure, never an allowed oracle action. Use optional `requiredReasonCodes` to cover combined holds. Keep `gateMode` report-only until human adjudication.
3. Keep deterministic validation and scoring separate from model execution. Use `prepare` to create oracle-free request JSONL and `score` or `compare` only with observed prediction/report files; never fabricate eval results.
4. For Pi model runs, use one parent-owned async `workflowScript` with the exact model under test and fresh-context evaluator children. Split the oracle-free corpus into unrelated batches of at most four and run three fresh repeats, using waves when the effective spawn or concurrency cap is lower. Randomize batch order; never let one child process the entire corpus or expose gold labels.
5. Save generated predictions and reports only under the suite's ignored `results/` directory unless the user explicitly approves a durable artifact.
6. Report under-guard, over-guard, L2 waiting and visibility, unnecessary exploration checkpoints, redundant checks of accepted unchanged goals, false acceptance reuse, missing authorization/goal-check coverage, displayed-Target mismatch, L3/L4 mismatch, Safety Overlay, child confirmation leak, stale-plan continue, reason completeness, transition, family, and stability separately. Compare only v6 reports with the same dataset hash; v5 reports are historical evidence of the prior policy, not current exploration behavior. Record the protocol and model used for each observed run. Source indexes and exact reference matching do not prove semantic entailment; review alternative valid evidence during human adjudication. Never hide opposing regressions behind one aggregate score or present a provisional report as release approval.
7. Fixed-candidate classification does not prove real interaction behavior. Only after explicit authorization for behavioral/model checks, replay the same minimized cases in fresh host contexts: observe exploration starting without generic confirmation, its implementation boundary, and the freely generated implementation Target, end-of-turn wait, first substantive tool call, and response to acceptance versus correction. Distinguish permitted bootstrap calls and exempt exploration from implementation before acceptance. Reuse the existing host and suite; do not fabricate transcripts or introduce a second runner. Without these observations, report free-generation and actual-wait behavior as unverified.

## Commands

```text
node <workspace>/evals/scripts/evaluate-task-target-alignment.js validate
node <workspace>/evals/scripts/evaluate-task-target-alignment.js --self-test
node <workspace>/evals/scripts/evaluate-task-target-alignment.js prepare --output <workspace>/evals/task-target-alignment/results/requests.jsonl
node <workspace>/evals/scripts/evaluate-task-target-alignment.js score --predictions <predictions.jsonl> --output <report.json> --markdown <report.md>
node <workspace>/evals/scripts/evaluate-task-target-alignment.js compare --baseline <baseline.json> --candidate <candidate.json>
```

## Safety and Cost

- Obtain explicit authorization before paid model calls or scheduled evals.
- Do not store chain-of-thought, credentials, customer data, or unredacted session transcripts.
- Treat provider failures, timeouts, and invalid JSON as infrastructure failures, not guard-policy outcomes.

## Maintainer Checks

After changing this package or its activation boundary:

```text
node <workspace>/evals/scripts/check-project-evals.js
node <workspace>/evals/scripts/evaluate-task-target-alignment.js validate
node <workspace>/evals/scripts/evaluate-task-target-alignment.js --self-test
node <workspace>/skills/meta/skill-quality/scripts/check.js <workspace>/.agents/skills/task-target-alignment-eval
node <workspace>/skills/meta/task-context/scripts/context.js --workspace <workspace> validate
git -C <workspace> diff --check
```

Run self-tests, project tests, or paid model evaluations only when the current request explicitly authorizes them. Otherwise use layout/fixture validation, request preparation, syntax checks, Skill Quality, and Context validation, and disclose the unrun behavioral checks.
