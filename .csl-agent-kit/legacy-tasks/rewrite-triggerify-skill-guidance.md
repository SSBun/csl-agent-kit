---
legacy: true
task_id: rewrite-triggerify-skill-guidance
reason: historical
source_sha256: 455c08589397a150251693f8cfa0c5b77b4c142da50df4b4bf15fe17a318cc7e
---

# Rewrite Triggerify skill guidance

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-07-23 10:46)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/rewrite-triggerify-skill-guidance/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/rewrite-triggerify-skill-guidance/original.md)

```
# Rewrite Triggerify skill guidance

**Status:** Completed (2026-07-23 10:46)

## Goal

- Rewrite the Triggerify skill in English.
- Make it self-contained and remove the project RFC as an operational source.
- Guide agents through safe creation, inspection, update, state management, deletion, and audit flows.
- Use only currently implemented CLI capabilities.

## Plan

- [x] Define the skill's operational and source-of-truth boundaries.
- [x] Document the seven existing management operations.
- [x] Add a post-mutation inspection flow using the current CLI.
- [x] Document matcher, scope, host-support, and reporting constraints.
- [x] Run the required rule audit after user permission.

## Result

Replaced the Triggerify skill with a concise English operational guide. It now treats the CLI as authoritative, uses qualified IDs for mutations, distinguishes configured and effective state, keeps project rules metadata-only, and avoids documenting the unimplemented standalone `check` command.

## Verification

Passed `skill-quality` package validation with no failures or warnings.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Define the skill's operational and source-of-truth boundaries."
  },
  {
    "id": "s2",
    "description": "Document the seven existing management operations."
  },
  {
    "id": "s3",
    "description": "Add a post-mutation inspection flow using the current CLI."
  },
  {
    "id": "s4",
    "description": "Document matcher, scope, host-support, and reporting constraints."
  },
  {
    "id": "s5",
    "description": "Run the required rule audit after user permission."
  }
]
```
