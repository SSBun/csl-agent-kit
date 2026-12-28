---
legacy: true
task_id: remove-super-agent-interface-folder
reason: historical
source_sha256: 3511212c9aea474cc69b3a2cced977b2cfd595fc39aed727995372292b64d81d
---

# Remove Super Agent Interface Folder

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-super-agent-interface-folder/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-super-agent-interface-folder/original.md)

```
# Remove Super Agent Interface Folder

## Plan

- [x] Confirm the folder contents and search for runtime, packaging, and documentation references.
- [x] Remove `skills/super-agent/agents/` without changing the skill workflow or bundled AGENTS source.
- [x] Run package tests, diff checks, and the required `skill-quality` audit.

## Review

- Removed the unreferenced `skills/super-agent/agents/openai.yaml` and its now-empty directory.
- Kept `skills/super-agent/SKILL.md` and `skills/super-agent/references/AGENTS.md` unchanged.
- Verified no runtime, package, or documentation references remain.
- `npm run check` passed: 6 CLI, 8 tips, and 4 Pi tests, plus install dry-run.
- Package dry-run contains the skill and bundled AGENTS reference but no super-agent `agents/` path.
- `git diff --check` passed.
- Required local quality gate audit ran; lint, governance, and resource checks passed. Its aggregate validator reports `Missing agents/interface.yaml`, which is expected after intentionally removing the one-off interface directory and is not a runtime/package requirement in this repository.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Confirm the folder contents and search for runtime, packaging, and documentation references."
  },
  {
    "id": "s2",
    "description": "Remove `skills/super-agent/agents/` without changing the skill workflow or bundled AGENTS source."
  },
  {
    "id": "s3",
    "description": "Run package tests, diff checks, and the required `skill-quality` audit."
  }
]
```
