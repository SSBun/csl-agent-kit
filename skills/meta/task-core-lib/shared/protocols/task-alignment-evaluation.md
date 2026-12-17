# Alignment Evaluation and Maintenance

This reference is for evaluation or protocol maintenance, not ordinary task startup. Runtime decisions remain governed by [Task Target Alignment](task-target-alignment.md).

## Decision Packet

Keep the compact self-check/evaluation packet session-local:

```text
level
preservedAtomIds
missingAtomIds
addedAtomIds
changedDimensions
unresolvedQuestion
safetyOverlay
reasonCodes
action
authorizedClauses
confirmationItems
checkpointReason
```

For show_checkpoint and continue_unchanged, authorizedClauses contains `{ clause, basis, sources }` for the complete Target, with direct_user or accepted_target basis and source message references. Evaluation clauses use outcome, doneWhen.0, doneWhen.1, etc., and optional boundaries. Sources are zero-based indexes into supplied authorization messages. Mechanical summaries may cite the same explicit sources as their conditions. Source-role/index checks alone never prove semantics or acceptance.

Show_checkpoint reasons are goal_recheck, user_requested, plan_graph_change, acceptance_unavailable, or trivial_display. Goal_recheck covers the complete Target in confirmationItems, even with direct-user authorization. A user_requested hold lists only requested local items; graph/recovery/trivial holds use empty lists. Preserve every active hold in reasonCodes. Whole-goal acceptance remains required for a new goal even when another hold is the primary reason.

Continue_unchanged requires accepted_target basis for every clause, no confirmationItems, and null checkpointReason. Other actions use empty goal-check lists and null reason. Continue_exploration and continue_solo have null level. Exploration never claims accepted-target reuse; SOLO records actual resolved mode/source and any real independent blocker without an L-level. The old continue_autonomous label is superseded. Show_continue is invalid.

L2 requires readiness, nontrivial work, no missing/untraceable commitment, no concrete difference, and no unresolved user decision. L3 identifies one unresolved question; L4 names changed dimensions. Identify the actual safety authority/action boundary internally, without exposing unnecessary mechanics to users.

A delegated packet instead contains sessionRole, mainTaskId, owningTaskId or planNode, action, changedDimensions, and reasonCodes; action is only continue_delegated or return_to_main. Never persist packets, acceptance flags, or hidden reasoning in task core.

## Validation

Keep shared protocols, injected contract, task consumers, project-local fixtures/scorer, focused contract assertions, and applicable host consumers consistent. Cover initial requests, complete revisions, clarification convergence, partial checks, user holds, stale/cross-scope acceptance, combined effects, graph changes, Safety, exploration, SOLO, and unchanged-Target reuse.

Report visible checkpoints, actual waiting, redundant checks, false acceptance reuse, and dropped inherited boundaries separately. Deterministic candidate classification and structural assertions do not prove semantic entailment, faithful generated Targets, or actual Agent waiting. Authorized fresh-context replay is a separate check; never claim unrun behavior passed.

Run Skill Quality on changed packages, reference/fixture validation, and diff/syntax checks. Run unit tests or model replay only with explicit authorization. Budget warnings never justify removing necessary decision rules. Preserve current-source baselines when the workspace contains unrelated changes.
