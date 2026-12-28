---
legacy: true
task_id: current-skills-optimization-implementation
reason: historical
source_sha256: cd693a056d7922d6f400af291cf61abec268dfaed580803780f287c06e6da10e
---

# Current Skills Optimization Implementation

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/current-skills-optimization-implementation/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/current-skills-optimization-implementation/original.md)

```
# Current Skills Optimization Implementation

## Plan

- [x] Split implementation into disjoint file groups for subagents.
- [x] Fix safety and workflow skill issues.
- [x] Harden installer, ignore policy, and CI validation.
- [x] Replace placeholder review references and tune interaction skills.
- [x] Align platform command/spec documentation.
- [x] Run verification commands from the optimization plan.
- [x] Review workspace status and summarize changed files.

## Review

Implementation completed across four file groups:

- Safety/workflow skills: `handoff-restore`, `venom-cli`, `beautiful-mermaid`, `release`, `handoff-save`, `sop-manager`.
- Installer/CI: `scripts/install.sh`, `.gitignore`, `.github/workflows/validate.yml`, `README.md`.
- Skill content quality: `code-reviewer` references, `same-page`, `brainstorming`, `figma-describe`.
- Platform docs: `commands/sop-activate.md`, `docs/superpowers/specs/2026-06-04-figma-describe-design.md`.

Verification performed:

- `bash -n scripts/install.sh`
- `git diff --check`
- `jq .` across all plugin and marketplace manifests
- Skill frontmatter validation loop from CI
- Command frontmatter validation loop from CI
- Analyze-project prompt docs path validation loop from CI
- Source keyword scan for removed unsafe/stale patterns
- `git status --short --untracked-files=all`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Split implementation into disjoint file groups for subagents."
  },
  {
    "id": "s2",
    "description": "Fix safety and workflow skill issues."
  },
  {
    "id": "s3",
    "description": "Harden installer, ignore policy, and CI validation."
  },
  {
    "id": "s4",
    "description": "Replace placeholder review references and tune interaction skills."
  },
  {
    "id": "s5",
    "description": "Align platform command/spec documentation."
  },
  {
    "id": "s6",
    "description": "Run verification commands from the optimization plan."
  },
  {
    "id": "s7",
    "description": "Review workspace status and summarize changed files."
  }
]
```
