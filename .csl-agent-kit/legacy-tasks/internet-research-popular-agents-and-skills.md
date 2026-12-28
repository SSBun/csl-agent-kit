---
legacy: true
task_id: internet-research-popular-agents-and-skills
reason: historical
source_sha256: b813a9ba03ec159192817d2c64ec5089a3784a608e06113c4320621c4f60c463
---

# Internet Research: Popular Agents and Skills

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/internet-research-popular-agents-and-skills/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/internet-research-popular-agents-and-skills/original.md)

```
# Internet Research: Popular Agents and Skills

## Plan

- [x] Research popular coding agents, agent frameworks, and skill/plugin ecosystems from current public internet sources.
- [x] Compare repeated capability patterns across those agents.
- [x] Write a Chinese report under `docs/analysis/` with source links and recommendations.
- [x] Verify the report file, links/source coverage, and workspace diff.

## Review

- Created `docs/analysis/popular-agents-and-skills-report.md`.
- Compared popular coding agents and agent frameworks using GitHub metadata collected on 2026-06-25.
- Identified high-frequency skill categories: repo understanding, file/shell/test loop, test triage, dependency docs, browser UI verification, code/security review, GitHub workflow, MCP/connectors, release gates, and handoff/SOP.
- Recommended highest-impact coding power additions: `test-triage`, `repo-map`, `dependency-docs`, `browser-ui-verify`, `security-review`, and release-gate SOPs.

Verification performed:

- Read the generated report.
- `rg -n 'https://|test-triage|repo-map|dependency-docs|browser-ui-verify|security-review|release-gate' docs/analysis/popular-agents-and-skills-report.md`
- `git diff --check`
- `git status --short --branch --untracked-files=all`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Research popular coding agents, agent frameworks, and skill/plugin ecosystems from current public internet sources."
  },
  {
    "id": "s2",
    "description": "Compare repeated capability patterns across those agents."
  },
  {
    "id": "s3",
    "description": "Write a Chinese report under `docs/analysis/` with source links and recommendations."
  },
  {
    "id": "s4",
    "description": "Verify the report file, links/source coverage, and workspace diff."
  }
]
```
