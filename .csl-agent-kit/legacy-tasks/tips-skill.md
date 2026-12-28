---
legacy: true
task_id: tips-skill
reason: historical
source_sha256: a4e91aeadf2b097342632911de4270ad215183925eff15e082160525ed42996d
---

# Tips Skill

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/tips-skill/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/tips-skill/original.md)

```
# Tips Skill

## Plan

- [x] Create the `tips` skill with minimal add/list/edit guidance.
- [x] Store user tips under `~/.ssbun-skills/tips/tips.md`.
- [x] Add scripts to append tips and inject tips into session context.
- [x] Add hooks for session start/new/resume/clear/compact and post-compact injection.
- [x] Update install/docs and verify scripts, hooks, and skill metadata.

## Review

- Added `skills/tips/SKILL.md` and `skills/tips/agents/openai.yaml`.
- Added `skills/tips/scripts/tips-add.sh` to append one short tip to `~/.ssbun-skills/tips/tips.md`.
- Added `skills/tips/scripts/tips-inject.sh` to inject stored tips into session context.
- Updated `hooks/hooks.json` so tips inject before SOP summaries on `SessionStart` (`startup|resume|clear|compact|new`) and before SOP reload on `PostCompact`.
- Updated README and plugin manifests to include `tips`.

Verification performed:

- `bash -n skills/tips/scripts/tips-add.sh skills/tips/scripts/tips-inject.sh scripts/install.sh`
- `jq .` for hook and plugin JSON files
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/tips`
- Temporary `HOME` test for `tips-add.sh` and `tips-inject.sh`
- Temporary `HOME` tests for `SessionStart` and `PostCompact` tips hook commands
- Hook order check: tips runs before SOP summary/reload
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Create the `tips` skill with minimal add/list/edit guidance."
  },
  {
    "id": "s2",
    "description": "Store user tips under `~/.ssbun-skills/tips/tips.md`."
  },
  {
    "id": "s3",
    "description": "Add scripts to append tips and inject tips into session context."
  },
  {
    "id": "s4",
    "description": "Add hooks for session start/new/resume/clear/compact and post-compact injection."
  },
  {
    "id": "s5",
    "description": "Update install/docs and verify scripts, hooks, and skill metadata."
  }
]
```
