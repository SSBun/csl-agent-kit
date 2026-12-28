---
legacy: true
task_id: install-super-agent-instructions-globally
reason: historical
source_sha256: cc112569f7cc5bd591f369d273bcffb03404097807cca852a165327dd9fbdc52
---

# Install Super Agent Instructions Globally

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/install-super-agent-instructions-globally/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/install-super-agent-instructions-globally/original.md)

```
# Install Super Agent Instructions Globally

## Plan

- [x] Back up the existing Codex and Claude instruction targets.
- [x] Link Codex, Agent Skills, and Claude Code to the bundled Super Agent instructions.
- [x] Verify all symlinks and backups, then run the required local quality gate rule audit.

## Review

- Codex, Agent Skills, and Claude Code now link directly to the bundled Super Agent instructions.
- Preserved the previous Codex file and Claude symlink in timestamped adjacent backups.
- Verified all three targets with `test -L` and exact `readlink` comparison; verified both backups and the original Claude link destination.
- Required local quality gate audit ran: lint, governance, and resource-boundary checks passed. Aggregate validation reports the repository's known release-only `Missing agents/interface.yaml` gap.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Back up the existing Codex and Claude instruction targets."
  },
  {
    "id": "s2",
    "description": "Link Codex, Agent Skills, and Claude Code to the bundled Super Agent instructions."
  },
  {
    "id": "s3",
    "description": "Verify all symlinks and backups, then run the required local quality gate rule audit."
  }
]
```
