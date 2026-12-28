---
legacy: true
task_id: tips-length-guard
reason: historical
source_sha256: 2f3c8d469a473e1a85b005dd915beb68e902d16d0a0940baa36327290c85fcfb
---

# Tips Length Guard

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/tips-length-guard/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/tips-length-guard/original.md)

```
# Tips Length Guard

## Plan

- [x] Add a length guard before `tips-add.sh` writes a tip.
- [x] Document the maximum tip length in `skills/tips/SKILL.md`.
- [x] Verify accepted and rejected tips do the right thing.

## Review

- Added a 240-character guard to `skills/tips/scripts/tips-add.sh`.
- The guard runs before directory/file creation, so rejected tips do not write anything.
- Documented the 240-character limit in `skills/tips/SKILL.md`.

Verification performed:

- `bash -n skills/tips/scripts/tips-add.sh`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/tips`
- Temporary `HOME` test: short tip is saved and injected.
- Temporary `HOME` test: 241-character tip is rejected and no tips file is created.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a length guard before `tips-add.sh` writes a tip."
  },
  {
    "id": "s2",
    "description": "Document the maximum tip length in `skills/tips/SKILL.md`."
  },
  {
    "id": "s3",
    "description": "Verify accepted and rejected tips do the right thing."
  }
]
```
