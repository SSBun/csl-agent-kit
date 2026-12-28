---
legacy: true
task_id: sop-manager-dynamic-user-sops
reason: historical
source_sha256: fe6c7428257baee103f0d49f4efcc8c9ee045ea6928c7f9f86b607d5c3ca65df
---

# SOP Manager Dynamic User SOPs

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-manager-dynamic-user-sops/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-manager-dynamic-user-sops/original.md)

```
# SOP Manager Dynamic User SOPs

## Plan

- [x] Rename `sop-creator` to `sop-manager` in the skill and docs.
- [x] Define `sop-manager list`, `create`, and `see` behavior in the skill.
- [x] Standardize SOP frontmatter on `name` and `description`.
- [x] Add a hook script that summarizes built-in SOPs and `~/.ssbun-skills/sops/*.md`.
- [x] Update `SessionStart` hook to run the summary script.
- [x] Verify JSON, script output, references, and workspace status.

## Review

- Renamed the skill to `sop-manager` and updated plugin manifests, README, Claude command docs, and analysis references.
- Replaced the old built-in SOP index with per-SOP YAML frontmatter summaries.
- Added `skills/sop-manager/scripts/sop-summaries.sh` to summarize built-in SOPs and user SOPs under `~/.ssbun-skills/sops/*.md`.
- Updated the Codex `SessionStart` hook to run the summary script, with a minimal fallback if the script is not found.
- Updated `scripts/install.sh` to remove the old Codex `sop-creator` symlink during install.

Verification performed:

- `jq . hooks/hooks.json .codex-plugin/plugin.json .claude-plugin/plugin.json .cursor-plugin/plugin.json .agents/plugins/marketplace.json .claude-plugin/marketplace.json .cursor-plugin/marketplace.json`
- `bash -n skills/sop-manager/scripts/sop-summaries.sh`
- `bash -n scripts/install.sh`
- `skills/sop-manager/scripts/sop-summaries.sh`
- `jq -r '.hooks.SessionStart[0].hooks[0].command' hooks/hooks.json | sh`
- Temporary `HOME` test with `~/.ssbun-skills/sops/release-hotfix.md`
- `rg` check for stale `sop-creator`, `skills/sop-creator`, `INDEX.md`, and `~/.agents/sops` references in active files
- `git status --short --untracked-files=all`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Rename `sop-creator` to `sop-manager` in the skill and docs."
  },
  {
    "id": "s2",
    "description": "Define `sop-manager list`, `create`, and `see` behavior in the skill."
  },
  {
    "id": "s3",
    "description": "Standardize SOP frontmatter on `name` and `description`."
  },
  {
    "id": "s4",
    "description": "Add a hook script that summarizes built-in SOPs and `~/.ssbun-skills/sops/*.md`."
  },
  {
    "id": "s5",
    "description": "Update `SessionStart` hook to run the summary script."
  },
  {
    "id": "s6",
    "description": "Verify JSON, script output, references, and workspace status."
  }
]
```
