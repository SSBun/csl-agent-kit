---
name: task
description: Manage the CSL Agent Kit task system. Use for concrete work, edits, research, adaptive planning, task lifecycle, Task Target alignment, dependency graphs, child tasks, evidence, reviews and long-term proposals and topic tags. Skip simple factual answers and open conversation.
---

# Task

Use one Task for each independently acceptable outcome. Read [Operations](references/operations.md) before creating, resuming or changing tasks, planning an implementation, executing work, or administering proposals. It defines the command inputs, workflow, completion gates and independent review loop. Use `csl-agent-kit tasks --workspace <workspace>` or `node <package-root>/bin/csl-agent-kit.js tasks --workspace <workspace>` from a source installation. Resolve the package root three directories above this Skill.

- For a read-only query, inspect `list task`, `proposals list` or `context task <id>` as needed. Do not initialize or change the workspace for a status question. Skip ordinary factual answers and open-ended discussion.
- Align the Target in conversation before registration. After alignment prepare, then create once with the complete plan. The Main Agent chooses explicit `atomicReason` with empty steps, ordered steps, or an acyclic graph. Specify tracking on every local node, including `none`. Do not ask for separate plan approval. Only start ready work. Resume existing plans without recreating them.
- For each step, identify what can be verified before it ends. Configure `tracking` for those units, stages or findings. Report verified results with `progress task <id> -` during execution. Include progress reporting in generated batch scripts. See [Step progress](references/progress.md).
- Treat JSON records as authoritative. Never infer authorization from storage. Do not use legacy task commands, parse old task Markdown, import old data or maintain a second task index.
- Record one self-check per target, complete child integration and satisfy independent review obligations. Reuse valid observations. Run `complete` for atomic completion checks. A delegate follows its authorized assignment without activating an owner Task. Task tracks business progress and references. Use Subagent for dispatch, communication, cancellation and session recovery.

Routing examples for maintainers are in [evals](evals/trigger_cases.json).
