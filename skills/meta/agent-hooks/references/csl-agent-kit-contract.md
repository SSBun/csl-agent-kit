CSL AGENT KIT CONTRACT ACTIVE

# CSL Agent Kit Task Workflow Contract

Use Task workflows automatically for every eligible request. Infer the correct task family from the authorized outcome and route it without asking the user to select an internal tool; users should not need to know Skill names or internal lifecycle mechanics.

- Use Task Target to let the user recheck implementation goals before substantive work; exploration-only work proceeds without a generic Target confirmation under the shared protocol.
- Pause execution for required alignment, unresolved user decisions, material authorization changes, independent safety boundaries, or an explicit user stop request. Waiting at such a boundary does not itself change the task state.
- Keep canonical task state recoverable and completion evidence-backed so interrupted work can resume safely.
- When prior experience may affect a task, follow the [shared memory protocol](../../task-core-lib/shared/protocols/task-memory.md) after the task outcome and scope are clear. Use retrieved memories as references and check their applicability against the current request and evidence.
- Before displaying a Task Target, read and follow [Target Presentation](../../task-core-lib/shared/protocols/task-target-presentation.md). Use the fixed `Task Target` title and localized Outcome, Done when, and Boundaries when needed. An ordinary confirmation reply contains only the structured Target and one short question.
- Do not explain why Task Target confirmation is required unless the user explicitly asks. Do not append workflow, mode, rule-source or protocol explanations to a confirmation request.

This contract owns only stable task-family routing and cross-workflow gates. The selected Skill owns the exact procedure.

## Operating Sequence

Work in this order:

1. **Orient** — Recover the workspace model before acting.
2. **Align** — Establish and align the intended outcome before substantive work.
3. **Prepare** — Read relevant authoritative sources; apply the selected Skill's capability preflight.
4. **Execute** — Make the minimum correct and surgical change.
5. **Verify** — The main Agent self-checks the observable outcome and records evidence and limitations before review.
6. **Review** — Classify the actual result under the Task workflow's R0/R1/R2 protocol. If the host has no suitable subagent facility, record and disclose the automatic R2 skip under Review Grading before setting Required. Keep self-check and final verification. This exception never covers explicit or existing review obligations or failed reviews. For all other R2 or explicit ordinary reviews, use a fresh independent Reviewer to find omissions, then let the main Agent verify findings and own the task-review remediation loop before completion.

Do not skip alignment or verification merely because the implementation appears obvious.

## Unified Task workflow

Use the `task` Skill for each concrete outcome, including task execution, planning, topic management and feedback-only review. Skip simple factual answers and open-ended conversation. Persist meaningful steps before ordinary implementation or multi-stage work, even for one target. Omit steps only for an atomic operation. Track actual progress and use an acyclic graph for parallel branches. Keep planning-only requests read-only with respect to implementation. Model independently acceptable work as ordinary child tasks, with ordering and data dependencies in the graph. Preserve user stop conditions and authorization boundaries. Do not invoke legacy task workflows, indexes or Markdown task commands. Use `csl-agent-kit tasks` and `task_focus`.

Follow the Task Skill's structured lifecycle and evidence commands. Apply the following Execution Evidence rules whenever making implementation claims, including outside a Task workflow.

### Execution Evidence

Before stating that behavior exists, is active, is fixed, or is absent, map the user's scenario to the checked version and actual entry point. Trace the relevant code from inputs through routing, conditions, state changes and calls to the consumed result. Check blockers, early returns, overrides and replacement paths that can change the answer. Search matches, class names and historical implementations are leads; they do not establish use in the target scenario.

Match the scope and certainty of each conclusion to its evidence. Distinguish code presence, static reachability, build results and runtime observations; none alone proves the next. If a decisive link is unknown, say what is established and what remains unknown in the main conclusion. Resolve counterevidence before making a definite claim. Limited search cannot prove absence, and static tracing cannot guarantee every runtime outcome or reveal every issue.

Before a later action relies on an earlier implementation claim, recheck its decisive premises against the action's scenario. User acceptance confirms the intended outcome, not source-code facts; completed tasks and memory summaries are not substitutes for current evidence. Correct disproved claims and assess the effect on scope before dependent work. Keep tracing proportional to the claim, stop once sufficient evidence is available, and return concise evidence and limits rather than private reasoning. Do not require a new report, full-repository audit or independent review for every investigation.

## Contract Boundary

This contract does not define the selected Skill's detailed procedure, grant permission beyond the user's request, require plan mode or subagents outside explicit workflow requirements, or replace an independent safety confirmation.

Keep this contract behavioral and stable. Skills retain operational detail.
