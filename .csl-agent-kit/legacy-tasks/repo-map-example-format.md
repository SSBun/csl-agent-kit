---
legacy: true
task_id: repo-map-example-format
reason: historical
source_sha256: ab7b727b3ae8d1beac31da21120f4d2d2db106422371397c917ba136e02d6468
---

# Repo Map Example Format

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-example-format/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-example-format/original.md)

```
# Repo Map Example Format

## Plan

- [x] Add a repo-map example markdown file as a reference resource.
- [x] Link the example from `skills/repo-map/SKILL.md`.
- [x] Make clear that example facts must not be copied into target reports.
- [x] Validate the skill and reference.

## Review

- Added `skills/repo-map/references/repo-map-web-example.md`.
- Linked the example from `skills/repo-map/SKILL.md` for saved report output or unclear format cases.
- The example includes `Project Glossary`, `Working Map`, and `Confidence`.
- The skill explicitly says not to copy example facts into target reports.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `test -f skills/repo-map/references/repo-map-web-example.md`
- `rg -n 'repo-map-web-example.md|docs/analysis/repo-map.md|Project Glossary|Working Map|Confidence|do not copy example facts' skills/repo-map/SKILL.md skills/repo-map/references/repo-map-web-example.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a repo-map example markdown file as a reference resource."
  },
  {
    "id": "s2",
    "description": "Link the example from `skills/repo-map/SKILL.md`."
  },
  {
    "id": "s3",
    "description": "Make clear that example facts must not be copied into target reports."
  },
  {
    "id": "s4",
    "description": "Validate the skill and reference."
  }
]
```
