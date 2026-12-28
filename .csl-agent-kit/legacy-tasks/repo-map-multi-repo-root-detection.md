---
legacy: true
task_id: repo-map-multi-repo-root-detection
reason: historical
source_sha256: b8ed2f8f11e7fd6d6f371a07030a0c7d16954f1115732607e6335a05de5cfeea
---

# Repo Map Multi-Repo Root Detection

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-multi-repo-root-detection/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-multi-repo-root-detection/original.md)

```
# Repo Map Multi-Repo Root Detection

## Plan

- [x] Update `repo-map` to detect whether the working folder is a git repo.
- [x] Add child git repository detection when the working folder is only a container.
- [x] Require separate maps/glossaries per child repository.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Validate the updated skill.

## Review

- Updated `skills/repo-map/SKILL.md` with a `Resolve project roots` first step.
- The skill now runs `git rev-parse --show-toplevel` to detect a root repo.
- If the working folder is not a git repo, it checks immediate child folders for `.git` and maps each child repository separately.
- CodeGraph usage is now scoped per project root instead of indexing a parent folder containing unrelated repos.
- Recorded the multi-repo correction in `tasks/lessons.md`.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `rg -n 'git rev-parse|show-toplevel|child git|child folders|separate|separately|project root|project roots|multi|多个项目|子 repo|git repo' skills/repo-map/SKILL.md tasks/lessons.md tasks/todo.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Update `repo-map` to detect whether the working folder is a git repo."
  },
  {
    "id": "s2",
    "description": "Add child git repository detection when the working folder is only a container."
  },
  {
    "id": "s3",
    "description": "Require separate maps/glossaries per child repository."
  },
  {
    "id": "s4",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s5",
    "description": "Validate the updated skill."
  }
]
```
