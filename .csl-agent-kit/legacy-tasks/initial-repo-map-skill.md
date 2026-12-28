---
legacy: true
task_id: initial-repo-map-skill
reason: historical
source_sha256: ce66676dbc7fe21b5fe9766839d088350a6fc5584e76f641eaee8ea087e125ff
---

# Initial Repo Map Skill

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/initial-repo-map-skill/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/initial-repo-map-skill/original.md)

```
# Initial Repo Map Skill

## Plan

- [x] Define `repo-map` as a lightweight pre-exploration skill for unknown repositories or unfamiliar modules.
- [x] Include optional CodeGraph indexing/query workflow with `rg`/manifest fallback.
- [x] Emphasize key types/classes, responsibilities, entry points, and call/impact relationships.
- [x] Add `repo-map` to the README skill table and install count.
- [x] Validate the new skill and record verification.

## Review

- Added `skills/repo-map/SKILL.md`.
- Designed `repo-map` to run before broad exploration of an unknown repository or unfamiliar module.
- Made key types/classes the center of the output: role, collaborators, owned state, effects, tests, and relationships.
- Added optional CodeGraph flow using `codegraph init`, `sync`, `status`, `files`, `query`, `callers`, `callees`, and `impact`, with `rg`/manifest fallback.
- Updated `README.md` with `repo-map` and corrected the install count to 15 skills.

Verification performed:

- `command -v codegraph`
- `codegraph --help`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `rg -n '13 skills|14 skills|15 skills|repo-map|codegraph (init|sync|status|files|query|callers|callees|impact|uninit)' README.md skills/repo-map/SKILL.md tasks/todo.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Define `repo-map` as a lightweight pre-exploration skill for unknown repositories or unfamiliar modules."
  },
  {
    "id": "s2",
    "description": "Include optional CodeGraph indexing/query workflow with `rg`/manifest fallback."
  },
  {
    "id": "s3",
    "description": "Emphasize key types/classes, responsibilities, entry points, and call/impact relationships."
  },
  {
    "id": "s4",
    "description": "Add `repo-map` to the README skill table and install count."
  },
  {
    "id": "s5",
    "description": "Validate the new skill and record verification."
  }
]
```
