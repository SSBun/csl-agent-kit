---
legacy: true
task_id: current-skills-audit
reason: historical
source_sha256: 7f76250e67106be4ff87b1c70c5290851e116dd2017b31e6bb15637d1facb20c
---

# Current Skills Audit

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/current-skills-audit/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/current-skills-audit/original.md)

```
# Current Skills Audit

## Plan

- [x] Inventory repository structure and current skill manifests.
- [x] Review existing lessons and project documentation.
- [x] Audit skill files for structure, trigger clarity, safety rules, and maintainability.
- [x] Check supporting scripts, commands, and docs for broken references or drift.
- [x] Write findings and recommendations to `docs/analysis/current-skills-audit.md`.
- [x] Add a review section with verification evidence.

## Review

Report created: `docs/analysis/current-skills-audit.md`

Verification performed:

- `find skills -maxdepth 2 -type f -name SKILL.md`
- `find . -maxdepth 3 -type f -print`
- `git status --short --untracked-files=all`
- `bash -n scripts/install.sh`
- `jq . .claude-plugin/plugin.json .cursor-plugin/plugin.json .codex-plugin/plugin.json .claude-plugin/marketplace.json .cursor-plugin/marketplace.json .agents/plugins/marketplace.json`
- Checked `analyze-project` prompt references to templates and `docs/analysis` output paths.

Top findings:

- `handoff-restore` has a contradictory existing-file branch.
- `venom-cli` classifies `gen-asset-code` as read-only even though it generates code.
- `beautiful-mermaid` and `venom-cli` instruct global npm installs without explicit approval.
- `code-reviewer` reference docs still contain placeholder content.
- `scripts/install.sh` needs safer symlink target checks.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Inventory repository structure and current skill manifests."
  },
  {
    "id": "s2",
    "description": "Review existing lessons and project documentation."
  },
  {
    "id": "s3",
    "description": "Audit skill files for structure, trigger clarity, safety rules, and maintainability."
  },
  {
    "id": "s4",
    "description": "Check supporting scripts, commands, and docs for broken references or drift."
  },
  {
    "id": "s5",
    "description": "Write findings and recommendations to `docs/analysis/current-skills-audit.md`."
  },
  {
    "id": "s6",
    "description": "Add a review section with verification evidence."
  }
]
```
