---
legacy: true
task_id: tips-confirmation-guard
reason: historical
source_sha256: d8c71b803178d1181e7c3d88b1091407eca38462a2bdec61159c68318d38f8b3
---

# Tips Confirmation Guard

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/tips-confirmation-guard/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/tips-confirmation-guard/original.md)

```
# Tips Confirmation Guard

## Plan

- [x] Require explicit confirmation before any tip write.
- [x] Update `tips-add.sh` so old direct calls fail without `--confirmed`.
- [x] Document the show-then-ask workflow in `skills/tips/SKILL.md`.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Verify confirmed writes, unconfirmed rejection, and validation.

## Review

- Updated `tips-add.sh` to require `--confirmed` before writing.
- Updated `skills/tips/SKILL.md` to require showing the exact tip and waiting for explicit user confirmation.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `bash -n skills/tips/scripts/tips-add.sh`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/tips`
- Temporary `HOME` test: unconfirmed write is rejected and no tips file is created.
- Temporary `HOME` test: confirmed short tip is saved and injected.
- Temporary `HOME` test: confirmed 241-character tip is rejected and no tips file is created.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Require explicit confirmation before any tip write."
  },
  {
    "id": "s2",
    "description": "Update `tips-add.sh` so old direct calls fail without `--confirmed`."
  },
  {
    "id": "s3",
    "description": "Document the show-then-ask workflow in `skills/tips/SKILL.md`."
  },
  {
    "id": "s4",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s5",
    "description": "Verify confirmed writes, unconfirmed rejection, and validation."
  }
]
```
