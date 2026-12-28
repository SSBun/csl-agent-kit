---
legacy: true
task_id: remove-redundant-install-confirmation
reason: historical
source_sha256: 66a911e58de51af198973b98a73cf4cefbc005836d93bb6f657d0155f3f87402
---

# Remove redundant install confirmation

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-07-23 10:53)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-redundant-install-confirmation/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-redundant-install-confirmation/original.md)

```
# Remove redundant install confirmation

**Status:** Completed (2026-07-23 10:53)

## Goal

Remove the second confirmation shown after users explicitly select integrations in `csl-agent-kit install`.

## Plan

- [x] Remove the external-CLI confirmation prompt.
- [x] Preserve integration selection and cancellation behavior.
- [x] Remove the downstream guard for the deleted confirmation response.

## Result

The installer now proceeds directly after the integration selection step. The obsolete downstream `confirmExternal` guard was also removed after it caused selected external integrations to fail.

## Verification

Not run; the user-provided failure localized the remaining obsolete guard.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove the external-CLI confirmation prompt."
  },
  {
    "id": "s2",
    "description": "Preserve integration selection and cancellation behavior."
  },
  {
    "id": "s3",
    "description": "Remove the downstream guard for the deleted confirmation response."
  }
]
```
