---
legacy: true
task_id: remove-release-orchestrator-sop
reason: historical
source_sha256: 9bc94e0a172afe0eb44e5198b31db45d822b54aad4ce32ecb76e3acfe2c886f1
---

# Remove Release Orchestrator SOP

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-release-orchestrator-sop/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-release-orchestrator-sop/original.md)

```
# Remove Release Orchestrator SOP

## Plan

- [x] Delete the built-in `release-orchestrator` SOP shell.
- [x] Update `skills/release/SKILL.md` to route directly to concrete existing release SOPs.
- [x] Verify SOP summaries no longer list `release-orchestrator`.
- [x] Validate affected skills and audit with `skill-quality`.
- [x] Record changed files and unresolved risks.

## Review

- Deleted `skills/sop-manager/sops/release-orchestrator.md`.
- Updated `skills/release/SKILL.md` so it no longer loads an orchestrator SOP.
- Release now:
  - checks workspace status directly.
  - discovers concrete release SOPs from built-in and user SOP directories.
  - ignores `project-version-update` as a publish SOP because it is version-prep only.
  - stops when no concrete matching release SOP exists.
  - requires explicit confirmation before tag, push, publish, upload, notarize, or remote release actions.

Verification performed:

- `rg -n "release-orchestrator|xcode-macos-dmg-release|python-pypi-release|cargo-crates-release" skills README.md hooks commands -S`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/release`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/sop-manager`
- `bash skills/sop-manager/scripts/sop-summaries.sh`
- `node skills/meta/skill-quality/scripts/check.js skills/release`
- `node skills/meta/skill-quality/scripts/check.js skills/sop-manager`
- `git diff --check -- skills/release/SKILL.md skills/sop-manager/sops/release-orchestrator.md tasks/todo.md`

Unresolved risk:

- local quality gate validation still reports the pre-existing `Missing agents/interface.yaml` issue for `skills/release` and `skills/sop-manager`; lint, governance check, and resource boundary check passed.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Delete the built-in `release-orchestrator` SOP shell."
  },
  {
    "id": "s2",
    "description": "Update `skills/release/SKILL.md` to route directly to concrete existing release SOPs."
  },
  {
    "id": "s3",
    "description": "Verify SOP summaries no longer list `release-orchestrator`."
  },
  {
    "id": "s4",
    "description": "Validate affected skills and audit with `skill-quality`."
  },
  {
    "id": "s5",
    "description": "Record changed files and unresolved risks."
  }
]
```
