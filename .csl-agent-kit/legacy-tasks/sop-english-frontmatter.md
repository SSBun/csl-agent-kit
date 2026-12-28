---
legacy: true
task_id: sop-english-frontmatter
reason: historical
source_sha256: b0175a901be1316d92fcd5d6d19a6d6cf664595d3b2385f22d95bff0f16c0e5c
---

# SOP English Frontmatter

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sop-english-frontmatter/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sop-english-frontmatter/original.md)

```
# SOP English Frontmatter

## Plan

- [x] Add SOP manager rule that all SOP frontmatter values must be written in English.
- [x] Convert built-in SOP frontmatter values to English.
- [x] Convert user-scoped SOP frontmatter values to English.
- [x] Validate frontmatter language, summary output, hooks, and skill metadata.
- [x] Audit changed SOP rules with `skill-quality`.

## Review

- Updated `skills/sop-manager/SKILL.md` to require English values in all SOP frontmatter.
- Converted frontmatter values to English in built-in SOP files and examples:
  - `skills/sop-manager/sops/swift-api-design.md`
  - `skills/sop-manager/references/process-sop-example.md`
  - `skills/sop-manager/references/rule-sop-example.md`
- Converted frontmatter values to English in all user-scoped SOPs under `/Users/caishilin/.ssbun-skills/sops/*.md`.
- Added an extra `swift-api-design` exclusion so Swift file organization prompts route to `swift-code-style` instead of API design.

Verification performed:

- Parsed 11 SOP/example files and asserted no Chinese characters in YAML frontmatter.
- Asserted required frontmatter fields: `name`, `description`, and `when_to_use`.
- `bash skills/sop-manager/scripts/sop-summaries.sh`
- Tested candidate matching for Swift API and Swift code organization prompts after English conversion.
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/sop-manager`
- `jq . hooks/hooks.json .codex-plugin/hooks/hooks.json`
- `cmp -s hooks/hooks.json .codex-plugin/hooks/hooks.json`
- `git diff --check -- hooks/hooks.json .codex-plugin/hooks/hooks.json skills/sop-manager/SKILL.md skills/sop-manager/scripts/sop-summaries.sh skills/sop-manager/scripts/sop-candidates.js skills/sop-manager/references/process-sop-example.md skills/sop-manager/references/rule-sop-example.md skills/sop-manager/sops/swift-api-design.md tasks/todo.md`
- `node skills/meta/skill-quality/scripts/check.js skills/sop-manager`

Unresolved risk:

- local quality gate validation still reports the pre-existing `Missing agents/interface.yaml` issue for `skills/sop-manager`; lint and governance passed. Resource boundary passed with a warning that `SKILL.md` is getting heavy at 908 estimated tokens.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add SOP manager rule that all SOP frontmatter values must be written in English."
  },
  {
    "id": "s2",
    "description": "Convert built-in SOP frontmatter values to English."
  },
  {
    "id": "s3",
    "description": "Convert user-scoped SOP frontmatter values to English."
  },
  {
    "id": "s4",
    "description": "Validate frontmatter language, summary output, hooks, and skill metadata."
  },
  {
    "id": "s5",
    "description": "Audit changed SOP rules with `skill-quality`."
  }
]
```
