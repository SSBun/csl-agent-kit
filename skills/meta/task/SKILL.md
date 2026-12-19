---
name: task
description: Manage the CSL Agent Kit task system. Use for concrete work, edits, research, adaptive planning, task lifecycle, Task Target alignment, dependency graphs, child tasks, evidence, reviews and long-term proposals and topic tags. Skip simple factual answers and open conversation.
---

# Task

Use one Task for each independently acceptable outcome. Read [Operations](references/operations.md) before creating, resuming or changing tasks, planning an implementation, executing work, or administering proposals. It defines the command inputs, workflow, completion gates and independent review loop. Use `csl-agent-kit tasks --workspace <workspace>` or `node <package-root>/bin/csl-agent-kit.js tasks --workspace <workspace>` from a source installation. Resolve the package root three directories above this Skill.

- For a read-only query, inspect `list task`, `list proposal` or `context task <id>` as needed. Do not initialize or change the workspace for a status question. Skip ordinary factual answers and open-ended discussion.
- For a concrete request, activate and focus the owner, align the Task Target, and use the smallest plan that handles dependencies, uncertainty and risk. Honor an explicit planning-only or feedback-only boundary. Record meaningful steps before implementation unless the work is a single indivisible operation. Use a graph for parallel branches and child tasks. The CLI determines logical readiness. The Agent chooses available execution providers and verifies their work.
- When planning multi-item or long-running work, configure `tracking` for steps with meaningful, observable intermediate results. Keep verified progress visible through Task checkpoints. Choose how to organize the work and when to report as conditions change. See [Progress tracking](references/operations.md#progress-tracking).
- Treat JSON records as authoritative. Never infer authorization from storage. Do not use legacy task commands, parse old task Markdown, import old data or maintain a second task index.
- Use current evidence for every target, complete integration when children exist, satisfy independent review obligations and verify the result before completion. A delegated reviewer or worker follows the supplied scope without activating an owner task.

Routing examples for maintainers are in [evals](evals/trigger_cases.json).
