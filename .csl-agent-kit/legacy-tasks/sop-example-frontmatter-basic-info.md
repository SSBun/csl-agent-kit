---
legacy: true
task_id: sop-example-frontmatter-basic-info
reason: historical
source_sha256: 6baf6da83e975a3ec08e8859c32b8203026f0021856ac0ab17e33b16d5c9acf9
---

# SOP Example Frontmatter Basic Info

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-example-frontmatter-basic-info/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-example-frontmatter-basic-info/original.md)

```
# SOP Example Frontmatter Basic Info

## Plan

- [x] Move basic SOP metadata from Markdown body into YAML frontmatter.
- [x] Renumber the remaining body sections so the document starts with purpose.
- [x] Keep revision history visible in the body.
- [x] Validate frontmatter and required SOP sections.
- [x] Audit the SOP documentation change with `skill-quality`.

## Review

- Moved SOP ID, creator, reviewer, approver, and effective date into the YAML frontmatter of `skills/sop-manager/references/good-sop-example.md`.
- Removed the body `## 1. 基本信息` section.
- Kept `## 修订记录` in the body and renumbered the main SOP sections from `## 1. 目的` through `## 10. Lessons`.

Verification performed:

- Parsed frontmatter and asserted `name`, `description`, `id`, `version`, `owner`, `created_by`, `reviewer`, `approver`, and `effective_date`.
- Asserted `## 1. 基本信息` is absent and the renumbered SOP sections are present.
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/sop-manager`
- `node skills/meta/skill-quality/scripts/check.js skills/sop-manager`
- `rg -n "^id:|^created_by:|^reviewer:|^approver:|^effective_date:|^## 1\\. 基本信息|^## 1\\. 目的|^## 修订记录" skills/sop-manager/references/good-sop-example.md`

Unresolved risk:

- local quality gate validation still reports the pre-existing `Missing agents/interface.yaml` issue for `skills/sop-manager`; lint, governance check, and resource boundary check passed.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Move basic SOP metadata from Markdown body into YAML frontmatter."
  },
  {
    "id": "s2",
    "description": "Renumber the remaining body sections so the document starts with purpose."
  },
  {
    "id": "s3",
    "description": "Keep revision history visible in the body."
  },
  {
    "id": "s4",
    "description": "Validate frontmatter and required SOP sections."
  },
  {
    "id": "s5",
    "description": "Audit the SOP documentation change with `skill-quality`."
  }
]
```
