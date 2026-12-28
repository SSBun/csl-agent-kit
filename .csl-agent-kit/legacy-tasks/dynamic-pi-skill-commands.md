---
legacy: true
task_id: dynamic-pi-skill-commands
reason: historical
source_sha256: 8d4278df9012feac6dfe1b715b7a0e101a70f1f6d657e6d818215ab84db5b92d
---

# Dynamic Pi Skill Commands

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/dynamic-pi-skill-commands/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/dynamic-pi-skill-commands/original.md)

```
# Dynamic Pi Skill Commands

## Plan

- [x] Replace the hard-coded CSL skill command list with dynamic discovery from `skills/*/SKILL.md`.
- [x] Parse each skill name from the folder name and description from `SKILL.md` frontmatter.
- [x] Keep the existing `/skill-name` alias behavior and busy-session follow-up behavior.
- [x] Verify extension loading, discovered command count, descriptions, package dry-run, and diff check.

## Review

- Rewrote `pi/extensions/csl-skill-commands.ts` to discover commands from `skills/*/SKILL.md` at extension load time.
- Source of truth follows the grilled decision: folder name is the command/skill name; frontmatter `description` is the command description.
- Added warnings for missing descriptions and mismatched frontmatter `name`, while still using the folder name.
- Preserved the previous behavior: commands send a skill-use request immediately when idle, or as `followUp` when the agent is busy.
- Updated `README.md` to document dynamic discovery.
- Verification performed:
  - Jiti-loaded `pi/extensions/csl-skill-commands.ts` and confirmed 17 commands.
  - Checked `/repo-map` description came from `skills/repo-map/SKILL.md` frontmatter.
  - Parsed `package.json`.
  - `npm pack --dry-run --json` includes Pi extension files.
  - `git diff --check` on changed Pi package files.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Replace the hard-coded CSL skill command list with dynamic discovery from `skills/*/SKILL.md`."
  },
  {
    "id": "s2",
    "description": "Parse each skill name from the folder name and description from `SKILL.md` frontmatter."
  },
  {
    "id": "s3",
    "description": "Keep the existing `/skill-name` alias behavior and busy-session follow-up behavior."
  },
  {
    "id": "s4",
    "description": "Verify extension loading, discovered command count, descriptions, package dry-run, and diff check."
  }
]
```
