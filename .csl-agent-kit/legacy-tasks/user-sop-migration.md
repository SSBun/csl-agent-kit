---
legacy: true
task_id: user-sop-migration
reason: historical
source_sha256: 613054ae622141e2a2d4e1723867e72a7b020bed98d2045759fb723cfc93552d
---

# User SOP Migration

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/user-sop-migration/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/user-sop-migration/original.md)

```
# User SOP Migration

## Plan

- [x] Check current and legacy user SOP directories for conflicts.
- [x] Move legacy `~/.sops/*.md` files into `~/.ssbun-skills/sops/`.
- [x] Verify SOP summary output includes the migrated user SOPs.

## Review

- Moved `/Users/caishilin/.sops/npm-publish-tool-or-native-app.md` to `/Users/caishilin/.ssbun-skills/sops/npm-publish-tool-or-native-app.md`.
- Moved `/Users/caishilin/.sops/typescript-cli.md` to `/Users/caishilin/.ssbun-skills/sops/typescript-cli.md`.
- Legacy `/Users/caishilin/.sops` no longer contains `.md` SOP files.

Verification performed:

- `find ~/.ssbun-skills/sops -maxdepth 1 -type f -name '*.md'`
- `find ~/.sops -maxdepth 1 -type f -name '*.md'`
- `skills/sop-manager/scripts/sop-summaries.sh`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Check current and legacy user SOP directories for conflicts."
  },
  {
    "id": "s2",
    "description": "Move legacy `~/.sops/*.md` files into `~/.ssbun-skills/sops/`."
  },
  {
    "id": "s3",
    "description": "Verify SOP summary output includes the migrated user SOPs."
  }
]
```
