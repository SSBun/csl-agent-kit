---
legacy: true
task_id: restore-workspace-workflow-guidance
reason: historical
source_sha256: 48eaa8c2393a925809218ce6a1153e4d45e99615dfd4fe530eea7a856bf95973
---

# Restore proactive workspace workflow guidance

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-07-23 11:28)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/restore-workspace-workflow-guidance/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/restore-workspace-workflow-guidance/original.md)

```
# Restore proactive workspace workflow guidance

**Status:** Completed (2026-07-23 11:28)

## Target

- [x] T1: The distributed agent rules explain the Context, Task, and Lessons mechanisms well enough to trigger them proactively without relying on hook injection.
- [x] T2: Each mechanism directs the agent to load and follow its corresponding workspace workflow skill for the actual work.
- [x] T3: Existing unrelated agent rules and workspace changes remain unchanged.

## Plan

1. Restore the useful mechanism guidance from the pre-refactor prompt and align it with the current skills.
2. Record the reusable correction without duplicating or conflicting with existing lessons.
3. Verify rule structure, focused diffs, and packaging references, then run the required local quality gate rule audit.

## Result

- T1: Restored separate Workspace Context, Goal-Driven Task Management, and Self-Improvement Loop sections in `references/agents.md`; the focused contract test passed and verifies the mechanism paths and proactive language.
- T2: Each restored section now requires loading and following the matching workspace skill before acting; local quality gate trigger evaluation passed all 37 positive, negative, and near-neighbor cases across the three skills.
- T3: `git diff --check` passed for the focused files, and inspection confirmed the remaining agent-rule sections were only renumbered. The full task test still has two unrelated existing failures: one malformed index entry and one stale `Checklist` expectation.
- Review: `APPROVED` in one pass; report: [restore-workspace-workflow-guidance](../artifacts/restore-workspace-workflow-guidance/reports/adversarial-review.md)
```

## 目标

```
[
  {
    "id": "t1",
    "description": "The distributed agent rules explain the Context, Task, and Lessons mechanisms well enough to trigger them proactively without relying on hook injection."
  },
  {
    "id": "t2",
    "description": "Each mechanism directs the agent to load and follow its corresponding workspace workflow skill for the actual work."
  },
  {
    "id": "t3",
    "description": "Existing unrelated agent rules and workspace changes remain unchanged."
  }
]
```
