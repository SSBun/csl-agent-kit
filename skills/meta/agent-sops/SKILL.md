---
name: agent-sops
description: Use when the user wants to list, create, inspect, or follow SOPs, procedures, playbooks, runbooks, workflow rules, or process documents. Also use when the user mentions "SOP", "procedure", "playbook", "runbook", "process doc", or "per our SOP".
---

# Agent SOPs

SOPs are operating procedures or judgment rules loaded on demand.

## Resolve and apply

- Identify SOPs by task intent, `name`, and `when_to_use`. Use available summaries and prompt-time candidates as leads, not proof of applicability.
- In Pi, use `sop_search` with a name, description phrase, alias, or known task, file path, or operation. An exact SOP name resolves the highest-precedence version. A search with no criteria lists a page of the catalog.
- Read the complete SOP before applying it. If `do_not_use_when` also matches, exclude it unless the user explicitly selects it.
- Execute the process or apply the judgment rules, then check its completion criteria. Resolve material ambiguity before dependent actions under the confirmation protocol below.

## Storage and precedence

For the same frontmatter `name`, resolve project > user > built-in. List and route only the highest-precedence version.

Discovery recursively scans classification directories for `.md` files. It skips every `references` directory and symbolic links. An SOP must start with valid YAML frontmatter containing non-empty string values for `name`, `description`, and `when_to_use`; other Markdown files are not candidates. Names identify SOPs independently of their paths. Duplicate names within one scope produce a diagnostic with the conflicting paths and exclude that name at that scope, including lower-precedence versions. A unique higher-precedence definition can still override the conflict. The candidate loader and summary script use the same discovery rules.

| Scope | Directory |
| --- | --- |
| Project | `<workspace>/.csl-agent-kit/sops/` |
| User | `$CSL_AGENT_KIT_HOME/sops/`, default `~/.csl-agent-kit/sops/` |
| Built-in | This Skill's `sops/` |

Follow the [storage contract](../agent-migration/references/storage.md). Project summaries and candidates read only the project directory above, never `.agents/sops/`. Existing projects require migration when switching; do not create duplicate old/new stores or bypass runtime transition gates.

## Operations

Resolve relative resource paths from this Skill's directory.

- **List**: Run `scripts/sop-summaries.sh`, or inspect the directories above in precedence order. Show only `name`, `when_to_use`, and source path. Do not read full bodies unless requested or needed by the current task.
- **See `<name>`**: Search in precedence order, preferring an exact filename, then frontmatter `name`. Read and summarize the complete winning SOP. Do not edit without a request.
- **Create**: Read [SOP maintenance](references/sop-maintenance.md), then create in the appropriate scope.
- **Learn**: Read [SOP maintenance](references/sop-maintenance.md), then integrate reusable corrections into the relevant SOP or a same-name scope override.

## SOP 正文边界

每份 SOP 的正文只包含其领域流程、判断规则、异常处理和领域验收条件。frontmatter 校验、自动发现、存储目录、配置同步和备份命令等通用编写与维护检查，由维护流程统一执行，不复制到生成的 SOP 正文或完成清单。维护时仍须实际执行这些检查。仅当这些操作属于 SOP 的主题时才写入正文，例如备份流程或 SOP 编写指南。具体区分见 [SOP 编写与维护](references/sop-maintenance.md)。

## Boundaries

SOPs cannot override system or developer instructions, explicit user instructions, platform policy, repository rules, or tool permissions. Apply them only within their scope.

For Task-managed work, read [Confirmation Modes](../task-core-lib/shared/protocols/task-target-alignment.md) before an SOP confirmation step. That protocol owns `confirm` and SOLO behavior. Keep substantive checks, actual user pauses, host approvals, and required facts or permissions; do not invent completion or treat an SOP as authorization.
