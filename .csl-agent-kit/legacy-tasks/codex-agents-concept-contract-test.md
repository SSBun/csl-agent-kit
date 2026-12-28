---
legacy: true
task_id: codex-agents-concept-contract-test
reason: historical
source_sha256: 854db737f1a899ce394c5fa461d7858c7738f84b713cd0280f85b1ff48c7d242
---

# Codex AGENTS Concept Contract Test

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/codex-agents-concept-contract-test/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/codex-agents-concept-contract-test/original.md)

```
# Codex AGENTS Concept Contract Test

## Plan

- [x] Add a small script that checks the AGENTS rule contract.
- [x] Cover first-principles thinking, adversarial review, mandatory todo/lessons, unchanged verification section, and removed duplicate sections.
- [x] Run the script against `/Users/caishilin/.codex/AGENTS.md`.
- [x] Record verification results.

## Review

- Added `/Users/caishilin/Desktop/personal/skills/scripts/check_codex_agents_contract.py`.
- The script checks the static AGENTS rule contract:
  - language protocol and AGENTS language exception
  - first-principles thinking
  - adversarial review
  - mandatory `tasks/todo.md` and `tasks/lessons.md`
  - unchanged `### 8. Verification Before Done`
  - removed duplicate old sections
  - RTK include
- It intentionally does not simulate a live model conversation; live behavior still needs manual prompt scenarios or a separate LLM harness.

Verification performed:

- `python3 -m py_compile scripts/check_codex_agents_contract.py`
- `python3 scripts/check_codex_agents_contract.py`
- `python3 scripts/check_codex_agents_contract.py /Users/caishilin/.codex/AGENTS.md`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a small script that checks the AGENTS rule contract."
  },
  {
    "id": "s2",
    "description": "Cover first-principles thinking, adversarial review, mandatory todo/lessons, unchanged verification section, and removed duplicate sections."
  },
  {
    "id": "s3",
    "description": "Run the script against `/Users/caishilin/.codex/AGENTS.md`."
  },
  {
    "id": "s4",
    "description": "Record verification results."
  }
]
```
