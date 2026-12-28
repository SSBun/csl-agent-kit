---
legacy: true
task_id: figma-describe-hook
reason: historical
source_sha256: 06fcf7524d06e18426c7f6751a1c39c244d4ff8c73379aa33b0bf9208fa6fbe7
---

# Figma Describe Hook

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/figma-describe-hook/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/figma-describe-hook/original.md)

```
# Figma Describe Hook

## Plan

- [x] Add a Codex `SessionStart` lifecycle hook for CSL SOP routing.
- [x] Add a Codex `PostToolUse` lifecycle hook for Figma/MasterGo design-fetch MCP tools.
- [x] Document `hooks/` in the repository layout.
- [x] Verify hook JSON, matcher coverage, and workspace status.

## Review

Added `hooks/hooks.json` with a `SessionStart` hook that injects the SOP routing prompt when the plugin loads in a Codex session.

Added `hooks/hooks.json` with a `PostToolUse` hook for Figma/MasterGo design-fetch MCP tools. The hook prints a mandatory reminder to use `figma-describe` before implementation, summary, or UI translation.

Updated `README.md` to document `hooks/` as bundled Codex lifecycle hooks.

Verification performed:

- `jq . hooks/hooks.json`
- Executed the `SessionStart` and `PostToolUse` hook commands extracted from `hooks/hooks.json`
- Tested matcher coverage against representative Figma and MasterGo MCP tool names
- Checked SOP and Figma routing references with `rg`
- Checked workspace status
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a Codex `SessionStart` lifecycle hook for CSL SOP routing."
  },
  {
    "id": "s2",
    "description": "Add a Codex `PostToolUse` lifecycle hook for Figma/MasterGo design-fetch MCP tools."
  },
  {
    "id": "s3",
    "description": "Document `hooks/` in the repository layout."
  },
  {
    "id": "s4",
    "description": "Verify hook JSON, matcher coverage, and workspace status."
  }
]
```
