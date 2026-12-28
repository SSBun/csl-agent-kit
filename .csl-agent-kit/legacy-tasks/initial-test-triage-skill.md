---
legacy: true
task_id: initial-test-triage-skill
reason: historical
source_sha256: 4b11e7c4f06dd147c6aafa847d2768c7cb17004b3b08dfce0d6e9029ecef3a00
---

# Initial Test Triage Skill

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/initial-test-triage-skill/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/initial-test-triage-skill/original.md)

```
# Initial Test Triage Skill

## Plan

- [x] Define what `test-triage` does and when it should trigger.
- [x] Create `skills/test-triage/SKILL.md` with a minimal diagnostic workflow.
- [x] Add `test-triage` to the README skill table.
- [x] Validate skill frontmatter and workspace diff.

## Review

- Added `skills/test-triage/SKILL.md`.
- Defined the skill as a reproduce -> diagnose -> fix -> verify loop for failing tests, CI failures, runtime errors, flaky behavior, regressions, and bug reports.
- Updated `README.md` with the new skill and corrected the global install count to 14 skills.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/test-triage`
- `rg -n '13 skills|14 skills|test-triage' README.md skills/test-triage/SKILL.md tasks/todo.md`
- `git diff --check`
- Full `quick_validate.py` across all existing skills was attempted but stops on pre-existing `skills/analyze-project` frontmatter key `argument-hint`; this is outside the new `test-triage` change.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Define what `test-triage` does and when it should trigger."
  },
  {
    "id": "s2",
    "description": "Create `skills/test-triage/SKILL.md` with a minimal diagnostic workflow."
  },
  {
    "id": "s3",
    "description": "Add `test-triage` to the README skill table."
  },
  {
    "id": "s4",
    "description": "Validate skill frontmatter and workspace diff."
  }
]
```
