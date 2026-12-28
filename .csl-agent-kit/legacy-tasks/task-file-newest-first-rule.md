---
legacy: true
task_id: task-file-newest-first-rule
reason: historical
source_sha256: 8f786ede4e4e018a95d269a6fbc5039f4bc92f95a3412e132e3a42f9bac1f6bf
---

# Task File Newest-First Rule

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/task-file-newest-first-rule/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/task-file-newest-first-rule/original.md)

```
# Task File Newest-First Rule

## Plan

- [x] Add a local `AGENTS.md` rule requiring newest-first ordering for `tasks/todo.md` and `tasks/lessons.md` entries.
- [x] Record this user correction in `tasks/lessons.md`, inserted at the top for readability.
- [x] Verify the changed rule structure and formatting.
- [x] Update this task entry with review evidence.

## Review

- Added `AGENTS.md` guidance that new `tasks/todo.md` and `tasks/lessons.md` entries must be inserted directly under the file title.
- Added the correction as the newest lesson: `2026-07-09 Task Files Newest First`.
- Inserted this task entry at the top of `tasks/todo.md`, following the new rule.

Verification performed:

- Read `AGENTS.md`, `tasks/lessons.md`, and `tasks/todo.md` to confirm newest-first placement.
- Python assertion confirmed `tasks/todo.md` starts with `# Task File Newest-First Rule` and `tasks/lessons.md` first lesson is `2026-07-09 Task Files Newest First`.
- `git diff --check -- AGENTS.md tasks/lessons.md tasks/todo.md`
- Confirmed temporary `reports/user_patterns.*` files from an earlier audit attempt were removed.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a local `AGENTS.md` rule requiring newest-first ordering for `tasks/todo.md` and `tasks/lessons.md` entries."
  },
  {
    "id": "s2",
    "description": "Record this user correction in `tasks/lessons.md`, inserted at the top for readability."
  },
  {
    "id": "s3",
    "description": "Verify the changed rule structure and formatting."
  },
  {
    "id": "s4",
    "description": "Update this task entry with review evidence."
  }
]
```
