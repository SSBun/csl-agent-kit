---
legacy: true
task_id: repo-map-remove-question-list
reason: historical
source_sha256: 9bee2683d8c3010b572e65aeba4ac355af19539c95fd89afd5421b36b1fbc5d5
---

# Repo Map Remove Question List

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-remove-question-list/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-remove-question-list/original.md)

```
# Repo Map Remove Question List

## Plan

- [x] Remove the default question-list section from all repo-map examples.
- [x] Update task records that described that section as part of the format.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Validate the references.

## Review

- Removed the default question-list section from all four repo-map reference examples.
- Updated historical task wording so it no longer describes that section as part of the repo-map format.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- no-residual search for the removed question-list heading across `skills/repo-map`, `tasks/todo.md`, and `tasks/lessons.md`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove the default question-list section from all repo-map examples."
  },
  {
    "id": "s2",
    "description": "Update task records that described that section as part of the format."
  },
  {
    "id": "s3",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s4",
    "description": "Validate the references."
  }
]
```
