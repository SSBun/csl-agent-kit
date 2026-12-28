---
legacy: true
task_id: inject-may-agents-skill
reason: historical
source_sha256: 32d810110a939752b2baf701203825b646a56964d82b29c74c3114ae5cd5a64c
---

# Inject May Agents Skill

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/inject-may-agents-skill/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/inject-may-agents-skill/original.md)

```
# Inject May Agents Skill

## Plan

- [x] Create `skills/inject-may-agents` with a copied AGENTS template.
- [x] Write the skill workflow for explicit invocation only.
- [x] Require final proposed AGENTS.md content to be shown before writing.
- [x] Validate skill metadata and check references.
- [x] Add a review section with verification evidence.

## Review

- Added `skills/inject-may-agents/SKILL.md`.
- Added `skills/inject-may-agents/references/AGENTS.template.md`, copied from the current English `AGENTS.md`.
- Added `skills/inject-may-agents/agents/openai.yaml` with implicit invocation disabled.
- Updated `README.md` and plugin manifests with the new skill and install count.

Verification performed:

- `python3 /Users/caishilin/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/inject-may-agents`
- `cmp -s skills/inject-may-agents/references/AGENTS.template.md /Users/caishilin/Library/Containers/com.tencent.xinWeChat/Data/Documents/xwechat_files/wxid_6iu30dwhwv3r22_a1e7/msg/file/2026-06/AGENTS.md`
- `rg -n "inject-may-agents|17 skills" README.md skills/inject-may-agents`
- `jq . .claude-plugin/plugin.json .cursor-plugin/plugin.json .codex-plugin/plugin.json .claude-plugin/marketplace.json .cursor-plugin/marketplace.json .agents/plugins/marketplace.json`
- `rg -n "inject-may-agents" README.md skills/inject-may-agents .claude-plugin .cursor-plugin .codex-plugin .agents/plugins`
- `git diff --check`
- `git status --short --untracked-files=all`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Create `skills/inject-may-agents` with a copied AGENTS template."
  },
  {
    "id": "s2",
    "description": "Write the skill workflow for explicit invocation only."
  },
  {
    "id": "s3",
    "description": "Require final proposed AGENTS.md content to be shown before writing."
  },
  {
    "id": "s4",
    "description": "Validate skill metadata and check references."
  },
  {
    "id": "s5",
    "description": "Add a review section with verification evidence."
  }
]
```
