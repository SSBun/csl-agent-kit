---
legacy: true
task_id: repo-map-deep-concepts-only
reason: historical
source_sha256: fcc84c38d703cc0059a46c3ff6fde2d9358b825757f919cfae12759041cf622e
---

# Repo Map Deep Concepts Only

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/repo-map-deep-concepts-only/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/repo-map-deep-concepts-only/original.md)

```
# Repo Map Deep Concepts Only

## Plan

- [x] Remove obvious inventory from repo-map output guidance.
- [x] Rewrite all four examples around business concepts, core logic modules, key type effects, business flows, relevance filters, and verification hooks.
- [x] Keep implementation details summarized rather than expanded.
- [x] Record the correction in `tasks/lessons.md`.
- [x] Validate the updated skill and references.

## Review

- Updated `skills/repo-map/SKILL.md` to reject obvious inventory in final output unless it explains business boundaries.
- Removed `Scope` and `Project Shape` style metadata from all four repo-map examples.
- Reworked all examples to focus on deep concepts: glossary, core concepts, core logic modules, key type effects, business flows, relevance filters, change targets, and verification hooks.
- Recorded the correction in `tasks/lessons.md`.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/repo-map`
- `rg -n '^## Scope|^### Project Shape|Language:|Framework:|Project:|Root:|Generated:|Project kind:' skills/repo-map/references/*.md`
- `rg -n 'Core Concepts|Core Logic Modules|Key Type Effects|Business Flows|Relevance Filter|Verification Hooks|obvious inventory|implementation detail|Deep Concepts Only|项目名|语言|框架|核心类型影响|无关区域' skills/repo-map tasks/lessons.md tasks/todo.md`
- `git diff --check`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Remove obvious inventory from repo-map output guidance."
  },
  {
    "id": "s2",
    "description": "Rewrite all four examples around business concepts, core logic modules, key type effects, business flows, relevance filters, and verification hooks."
  },
  {
    "id": "s3",
    "description": "Keep implementation details summarized rather than expanded."
  },
  {
    "id": "s4",
    "description": "Record the correction in `tasks/lessons.md`."
  },
  {
    "id": "s5",
    "description": "Validate the updated skill and references."
  }
]
```
