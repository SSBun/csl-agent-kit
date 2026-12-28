---
legacy: true
task_id: repo-map-glossary-correction
reason: historical
source_sha256: 124044c6ad776257da47668f9c57c05e754c8b53fd7ee3b7ab9909813fce75a7
---

# Repo Map Glossary Correction

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-glossary-correction/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-glossary-correction/original.md)

```
# Repo Map Glossary Correction

## Plan

- [x] Update `repo-map` so it produces a project glossary, not only a structural map.
- [x] Make glossary evidence-backed and focused on preventing user-agent terminology gaps.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Validate the updated skill.

## Review

- Updated `skills/repo-map/SKILL.md` so its required output has both `Project Glossary` and `Working Map`.
- Glossary entries now cover domain terms, code terms, project-specific meaning, confusing nearby terms, and evidence source.
- Workflow now collects repeated domain words and builds an evidence-backed glossary before tracing relationships.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `rg -n 'glossary|Glossary|shared vocabulary|understanding gaps|Not the same as|Source|Unknown|domain terms|code terms|基础 glossary|理解偏差' skills/repo-map/SKILL.md tasks/lessons.md tasks/todo.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Update `repo-map` so it produces a project glossary, not only a structural map."
  },
  {
    "id": "s2",
    "description": "Make glossary evidence-backed and focused on preventing user-agent terminology gaps."
  },
  {
    "id": "s3",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s4",
    "description": "Validate the updated skill."
  }
]
```
