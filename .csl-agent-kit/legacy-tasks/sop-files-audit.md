---
legacy: true
task_id: sop-files-audit
reason: historical
source_sha256: 467ea6d8957ab2788daab6d9e658ebdd6058569cbbcc9d796bc4659c0c3c9b2e
---

# SOP Files Audit

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-files-audit/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-files-audit/original.md)

```
# SOP Files Audit

## Plan

- [x] Identify built-in, current user, and legacy user SOP files.
- [x] Read every discovered SOP file.
- [x] Check frontmatter, trigger visibility, path consistency, and referenced SOP availability.
- [x] Report findings without modifying SOP behavior.

## Review

- Audited built-in SOPs:
  - `/Users/caishilin/Desktop/personal/skills/skills/sop-manager/sops/release-orchestrator.md`
  - `/Users/caishilin/Desktop/personal/skills/skills/sop-manager/sops/swift-api-design.md`
- Audited legacy user SOPs:
  - `/Users/caishilin/.sops/npm-publish-tool-or-native-app.md`
  - `/Users/caishilin/.sops/typescript-cli.md`
- Current user SOP directory `~/.ssbun-skills/sops` has no SOP files.

Verification performed:

- `find skills/sop-manager/sops -maxdepth 1 -type f -name '*.md'`
- `find ~/.ssbun-skills/sops -maxdepth 1 -type f -name '*.md'`
- `find ~/.sops -maxdepth 1 -type f -name '*.md'`
- `skills/sop-manager/scripts/sop-summaries.sh`
- `nl -ba` on all discovered SOP files
- `rg` for SOP path references and release orchestrator target names
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Identify built-in, current user, and legacy user SOP files."
  },
  {
    "id": "s2",
    "description": "Read every discovered SOP file."
  },
  {
    "id": "s3",
    "description": "Check frontmatter, trigger visibility, path consistency, and referenced SOP availability."
  },
  {
    "id": "s4",
    "description": "Report findings without modifying SOP behavior."
  }
]
```
