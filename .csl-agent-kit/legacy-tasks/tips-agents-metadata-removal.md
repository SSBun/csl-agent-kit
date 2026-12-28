---
legacy: true
task_id: tips-agents-metadata-removal
reason: historical
source_sha256: e39e2f1747192c3db07b1ec2c1bd0106013156a7317b90f0016f4e8bebcc03fe
---

# Tips Agents Metadata Removal

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/tips-agents-metadata-removal/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/tips-agents-metadata-removal/original.md)

```
# Tips Agents Metadata Removal

## Plan

- [x] Remove optional `skills/tips/agents/` metadata.
- [x] Verify the `tips` skill still validates and scripts remain present.

## Review

- Removed `skills/tips/agents/openai.yaml`.
- `tips` now contains only `SKILL.md` and the two scripts it needs.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/tips`
- `find skills/tips -maxdepth 3 -type f`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove optional `skills/tips/agents/` metadata."
  },
  {
    "id": "s2",
    "description": "Verify the `tips` skill still validates and scripts remain present."
  }
]
```
