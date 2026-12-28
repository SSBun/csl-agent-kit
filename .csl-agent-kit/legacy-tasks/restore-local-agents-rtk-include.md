---
legacy: true
task_id: restore-local-agents-rtk-include
reason: historical
source_sha256: b35cb084a60fe704a7431d8cc813b32ee335f69b83e20787a19bc83b2e4bd441
---

# Restore Local AGENTS RTK Include

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/restore-local-agents-rtk-include/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/restore-local-agents-rtk-include/original.md)

```
# Restore Local AGENTS RTK Include

## Plan

- [x] Restore `@/Users/caishilin/.codex/RTK.md` only in `/Users/caishilin/.codex/AGENTS.md`.
- [x] Keep `/Users/caishilin/Desktop/personal/skills/skills/inject-may-agents/references/AGENTS.template.md` without the local include.
- [x] Correct the lesson so it applies to portable templates, not the local AGENTS file.
- [x] Re-run AGENTS/template checks and local quality gate audit.

## Review

- Restored `@/Users/caishilin/.codex/RTK.md` in `/Users/caishilin/.codex/AGENTS.md`.
- Kept `/Users/caishilin/Desktop/personal/skills/skills/inject-may-agents/references/AGENTS.template.md` free of the local RTK include.
- Corrected the lesson to say portable AGENTS templates must not contain local absolute-path includes, while the user's local AGENTS may.
- `scripts/check_codex_agents_contract.py` remains portable: it checks shared rule concepts, not local-only tooling includes.

local quality gate audit:

- `quick_validate.py` passed for `/Users/caishilin/Desktop/personal/skills/skills/inject-may-agents`.
- `check.js` still reports the pre-existing `Missing agents/interface.yaml` metadata gap.
- Treating that metadata gap as a release-only gate; lint, governance check, and resource boundary check passed.

Verification performed:

- `rg -n "@/Users/caishilin/.codex/RTK.md" /Users/caishilin/.codex/AGENTS.md skills/inject-may-agents/references/AGENTS.template.md`
- `python3 -B scripts/check_codex_agents_contract.py /Users/caishilin/.codex/AGENTS.md`
- `python3 -B scripts/check_codex_agents_contract.py skills/inject-may-agents/references/AGENTS.template.md`
- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/inject-may-agents`
- `node skills/meta/skill-quality/scripts/check.js skills/inject-may-agents`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Restore `@/Users/caishilin/.codex/RTK.md` only in `/Users/caishilin/.codex/AGENTS.md`."
  },
  {
    "id": "s2",
    "description": "Keep `/Users/caishilin/Desktop/personal/skills/skills/inject-may-agents/references/AGENTS.template.md` without the local include."
  },
  {
    "id": "s3",
    "description": "Correct the lesson so it applies to portable templates, not the local AGENTS file."
  },
  {
    "id": "s4",
    "description": "Re-run AGENTS/template checks and local quality gate audit."
  }
]
```
