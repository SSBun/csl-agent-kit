---
legacy: true
task_id: global-agents-rule-optimization
reason: historical
source_sha256: d84f60388e2706dfefb05b9f2b8bbd03ebadca9c5f297c836715fe40fdaf3278
---

# Global AGENTS Rule Optimization

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/global-agents-rule-optimization/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/global-agents-rule-optimization/original.md)

```
# Global AGENTS Rule Optimization

## Plan

- [x] Preserve mandatory `tasks/todo.md` and `tasks/lessons.md` compliance.
- [x] Keep `### 8. Verification Before Done` unchanged.
- [x] Merge duplicate thinking, planning, task-management, and simplicity rules.
- [x] Record the correction about todo/lessons in `tasks/lessons.md`.
- [x] Audit the updated rules with `skill-quality` and verify the final diff.

## Review

- Updated `/Users/caishilin/.codex/AGENTS.md` in English.
- Merged `Think Before Coding` and `Engineering Mindset` into `Engineering Thinking`.
- Merged `Goal-Driven Execution` and `Task Management` into `Goal-Driven Task Management`.
- Removed duplicate `Core Principles` while preserving root-cause and minimum-code rules under `Simplicity First`.
- Kept `### 8. Verification Before Done` unchanged.
- Preserved strong `tasks/todo.md` and `tasks/lessons.md` compliance rules.
- Recorded the todo/lessons correction in `tasks/lessons.md`.

local quality gate audit:

- Scope is an AGENTS rule-file cleanup, not a skill package or release.
- No trigger boundary changed for a skill; no `trigger_eval.py` required.
- Lightest reliable process applies: inspect changed rules, remove duplication, verify with grep and diff check.

Verification performed:

- `rg -n "^## Engineering Mindset|^## Task Management|^## Core Principles|^### 8\\. Verification Before Done|tasks/todo\\.md|tasks/lessons\\.md" /Users/caishilin/.codex/AGENTS.md`
- `git diff --check -- tasks/todo.md tasks/lessons.md`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Preserve mandatory `tasks/todo.md` and `tasks/lessons.md` compliance."
  },
  {
    "id": "s2",
    "description": "Keep `### 8. Verification Before Done` unchanged."
  },
  {
    "id": "s3",
    "description": "Merge duplicate thinking, planning, task-management, and simplicity rules."
  },
  {
    "id": "s4",
    "description": "Record the correction about todo/lessons in `tasks/lessons.md`."
  },
  {
    "id": "s5",
    "description": "Audit the updated rules with `skill-quality` and verify the final diff."
  }
]
```
