---
legacy: true
task_id: sop-manager-lessons
reason: historical
source_sha256: 8418b4f8bb0b2985211813512c856c170ab431ebf0d955442edb697bd55fb161
---

# SOP Manager Lessons

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-manager-lessons/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-manager-lessons/original.md)

```
# SOP Manager Lessons

## Plan

- [x] Add `sop-manager learn` behavior for reusable mistake/lesson capture.
- [x] Extend SOP templates with a lessons section.
- [x] Record the user correction in `tasks/lessons.md`.
- [x] Verify the updated skill text.

## Review

- Added `sop-manager learn` for reusable mistake/lesson capture.
- Added `## Lessons` to the SOP creation template.
- Defined companion user SOPs like `~/.ssbun-skills/sops/{built-in-name}-lessons.md` for lessons related to built-in SOPs, so built-in SOP files are not modified or shadowed.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `rg` check for `sop-manager learn`, `## Lessons`, and companion lesson references.
- Read the updated `sop-manager` command section.
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add `sop-manager learn` behavior for reusable mistake/lesson capture."
  },
  {
    "id": "s2",
    "description": "Extend SOP templates with a lessons section."
  },
  {
    "id": "s3",
    "description": "Record the user correction in `tasks/lessons.md`."
  },
  {
    "id": "s4",
    "description": "Verify the updated skill text."
  }
]
```
