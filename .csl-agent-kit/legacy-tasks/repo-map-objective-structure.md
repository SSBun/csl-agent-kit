---
legacy: true
task_id: repo-map-objective-structure
reason: historical
source_sha256: 243404eb02f1d846e410091487b9cfc737cf6c54de2e87aefc92ce656af2b6f6
---

# Repo Map Objective Structure

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-objective-structure/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-objective-structure/original.md)

```
# Repo Map Objective Structure

## Plan

- [x] Remove subjective/audit-style sections from the repo-map skill.
- [x] Update repo-map examples to show objective structure, modules, and key types.
- [x] Rewrite the generated `ZHShortStory` repo-map file in the objective format.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Validate the skill, examples, and generated file.

## Review

- Updated `skills/repo-map/SKILL.md` so repo-map outputs objective structure only: component summary, glossary, file structure, modules, key types, and core flows.
- Rewrote all four repo-map reference examples to remove `Risk`, `Confidence`, `Relevance Filter`, `Change Targets`, and `Verification Hooks`.
- Rewrote `ZHShortStory/docs/analysis/repo-map.md` in the objective format.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `rg -n 'Risk|risk|Confidence|confidence|Relevance Filter|Change Targets|Verification Hooks|Why It Matters|Open Questions|open questions|audit|审计|风险|置信|建议|问题清单' skills/repo-map /Users/caishilin/Documents/SharkSpace/native-short-reader/ZHShortStory/docs/analysis/repo-map.md tasks/lessons.md`
- `rg -n '^## Component Summary|^## Project Glossary|^## Working Map|^### File Structure|^### Modules|^### Key Types|^### Core Flows' /Users/caishilin/Documents/SharkSpace/native-short-reader/ZHShortStory/docs/analysis/repo-map.md skills/repo-map/references/*.md`
- `git diff --check`
- `git diff --check -- docs/analysis/repo-map.md`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove subjective/audit-style sections from the repo-map skill."
  },
  {
    "id": "s2",
    "description": "Update repo-map examples to show objective structure, modules, and key types."
  },
  {
    "id": "s3",
    "description": "Rewrite the generated `ZHShortStory` repo-map file in the objective format."
  },
  {
    "id": "s4",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s5",
    "description": "Validate the skill, examples, and generated file."
  }
]
```
