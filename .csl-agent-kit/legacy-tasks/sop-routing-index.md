---
legacy: true
task_id: sop-routing-index
reason: historical
source_sha256: 2cf1b35d45d85e0590b403906ab65296bd594abc7f5d3a2dd821aa93d9347301
---

# SOP Routing Index

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-routing-index/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-routing-index/original.md)

```
# SOP Routing Index

## Plan

- [x] Create a lightweight built-in SOP index under `skills/sop-manager/sops/`.
- [x] Add a plugin `SessionStart` hook that points procedural work to the index.
- [x] Update `sop-manager` lookup guidance to read the built-in index before individual built-in SOPs.
- [x] Verify index references and workspace status.

## Review

Created a lightweight frontmatter summary router for built-in SOPs.

Added SOP routing to `hooks/hooks.json` as a `SessionStart` hook:

- Do not read SOP files by default.
- For procedural work only, consult SOP summaries from frontmatter.
- Do not read unrelated SOP files.

Updated `skills/sop-manager/SKILL.md` so built-in SOP lookup reads the index first.

Verification performed:

- Read `hooks/hooks.json`.
- Read SOP frontmatter summaries.
- Checked index references with `rg`.
- Verified referenced SOP files exist.
- Checked `git status --short --untracked-files=all`.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Create a lightweight built-in SOP index under `skills/sop-manager/sops/`."
  },
  {
    "id": "s2",
    "description": "Add a plugin `SessionStart` hook that points procedural work to the index."
  },
  {
    "id": "s3",
    "description": "Update `sop-manager` lookup guidance to read the built-in index before individual built-in SOPs."
  },
  {
    "id": "s4",
    "description": "Verify index references and workspace status."
  }
]
```
