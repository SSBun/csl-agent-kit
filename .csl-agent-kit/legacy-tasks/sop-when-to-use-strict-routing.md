---
legacy: true
task_id: sop-when-to-use-strict-routing
reason: historical
source_sha256: 74690e3a01dd099fc2ba344dd3cce6d2a38aa899b70c2e6ea7830597ac3bc672
---

# SOP When-To-Use Strict Routing

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-when-to-use-strict-routing/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-when-to-use-strict-routing/original.md)

```
# SOP When-To-Use Strict Routing

## Plan

- [x] Remove legacy `description` fallback from the SOP summary formatter.
- [x] Update SOP manager docs so `when_to_use` is the only routing field.
- [x] Validate summary output and skill metadata.
- [x] Audit the SOP manager change with `skill-quality`.

## Review

- Removed legacy `description` fallback from `skills/sop-manager/scripts/sop-summaries.sh`.
- Updated `skills/sop-manager/SKILL.md` so SOP routing only uses `when_to_use` or `name`.
- Missing `when_to_use` now appears as `Missing when_to_use frontmatter.` in summaries, which makes unmigrated SOPs visible.

Verification performed:

- `bash -n skills/sop-manager/scripts/sop-summaries.sh`
- `bash skills/sop-manager/scripts/sop-summaries.sh`
- `rg -n 'legacy|旧版|description fallback|field description|name or description|No when_to_use or description' skills/sop-manager/SKILL.md skills/sop-manager/scripts/sop-summaries.sh`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/sop-manager`
- `git diff --check -- skills/sop-manager/SKILL.md skills/sop-manager/scripts/sop-summaries.sh tasks/todo.md`
- `node skills/meta/skill-quality/scripts/check.js skills/sop-manager`

Unresolved risk:

- local quality gate validation still reports the pre-existing `Missing agents/interface.yaml` issue for `skills/sop-manager`; lint, governance check, and resource boundary check passed.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove legacy `description` fallback from the SOP summary formatter."
  },
  {
    "id": "s2",
    "description": "Update SOP manager docs so `when_to_use` is the only routing field."
  },
  {
    "id": "s3",
    "description": "Validate summary output and skill metadata."
  },
  {
    "id": "s4",
    "description": "Audit the SOP manager change with `skill-quality`."
  }
]
```
