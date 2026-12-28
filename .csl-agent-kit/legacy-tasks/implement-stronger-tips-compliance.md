---
legacy: true
task_id: implement-stronger-tips-compliance
reason: historical
source_sha256: ddd7261fb020a51f6d0240be41c3229de0eaa679267c31fe81275ff4a3f99110
---

# Implement Stronger Tips Compliance

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/implement-stronger-tips-compliance/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/implement-stronger-tips-compliance/original.md)

```
# Implement Stronger Tips Compliance

## Plan

- [x] Inspect the current tips implementation, hook adapters, tests, and dirty workspace without disturbing unrelated work.
- [x] Add failing coverage for confirmation, normalization boundaries, per-tip/quantity/total limits, duplicates, multiline input, and mandatory injection wording.
- [x] Implement the minimum shared validation and injection changes.
- [x] Wire complete tips injection into every supported per-turn lifecycle while preserving session and compaction coverage.
- [x] Extend doctor diagnostics for limits, malformed data, injection preview, and lifecycle coverage.
- [x] Update user-facing skill guidance and trigger evaluations without broadening automatic capture.
- [x] Run focused tests, shell/static checks, diff review, and the required `skill-quality` audit.

## Review

Implemented stronger tips capture and compliance semantics:

- Kept explicit preview and confirmation mandatory before every write; ordinary preferences still do not trigger automatic saving.
- Added semantic guidance for durable, cross-task, single-behavior, non-sensitive tips and allowed normalization before confirmation.
- Enforced 120 characters per tip, 20 tips, 2,000 total tip characters, single-line/nonblank input, and exact duplicate rejection.
- Changed injected tips into confirmed persistent user instructions that are mandatory whenever applicable.
- Added complete per-turn refresh through `UserPromptSubmit` hooks and Pi `before_agent_start`, while preserving session start, resume, and compaction refresh.
- Expanded doctor output with limits, malformed/overlong/duplicate diagnostics, lifecycle coverage, and the full injection preview.
- Added eight tips tests and strengthened Pi tests to prove that changed tips are reloaded before the next agent turn.

Verification performed:

- `npm run check`: 6 CLI tests, 8 tips tests, and 4 Pi tests passed; install dry-run passed.
- Trigger evaluation: 0 false positives, 0 false negatives, precision 1.0, recall 1.0 across 20 cases.
- Bash syntax, JSON parsing, hook parity, TypeScript no-emit check, Unicode 120/121-character boundary, doctor lifecycle smoke test, and `git diff --check` passed.
- Required `skill-quality` audit ran: lint, governance, and resource-boundary checks passed; the aggregate validator still reports the repository-wide packaging convention gap `Missing agents/interface.yaml`, which predates this change and is not added speculatively for tips alone.

Unresolved risk:

- Hook-only clients may retain repeated `UserPromptSubmit` context in conversation history because they lack Pi-style ephemeral system-prompt replacement; the agreed 20-tip/2,000-character limits bound each injection, but host-specific accumulation remains outside this repository's control.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Inspect the current tips implementation, hook adapters, tests, and dirty workspace without disturbing unrelated work."
  },
  {
    "id": "s2",
    "description": "Add failing coverage for confirmation, normalization boundaries, per-tip/quantity/total limits, duplicates, multiline input, and mandatory injection wording."
  },
  {
    "id": "s3",
    "description": "Implement the minimum shared validation and injection changes."
  },
  {
    "id": "s4",
    "description": "Wire complete tips injection into every supported per-turn lifecycle while preserving session and compaction coverage."
  },
  {
    "id": "s5",
    "description": "Extend doctor diagnostics for limits, malformed data, injection preview, and lifecycle coverage."
  },
  {
    "id": "s6",
    "description": "Update user-facing skill guidance and trigger evaluations without broadening automatic capture."
  },
  {
    "id": "s7",
    "description": "Run focused tests, shell/static checks, diff review, and the required `skill-quality` audit."
  }
]
```
