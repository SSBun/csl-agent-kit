---
name: agent-sops
description: Use when the user wants to list, create, inspect, or follow SOPs, procedures, playbooks, runbooks, workflow rules, or process documents. Also use when the user mentions "SOP", "procedure", "playbook", "runbook", "process doc", or "per our SOP".
---

# Agent SOPs

SOPs are operating procedures or judgment rules loaded on demand.

## Resolve and apply

- Identify SOPs by task intent, `name`, and `when_to_use`. Use session summaries and prompt-time candidates as leads, not proof of applicability.
- Read the complete SOP before applying it. If `do_not_use_when` also matches, exclude it unless the user explicitly selects it.
- Execute the process or apply the judgment rules, then check its completion criteria. Resolve material ambiguity before dependent actions under the confirmation protocol below.

## Storage and precedence

For the same frontmatter `name`, resolve project > user > built-in. List and route only the highest-precedence version.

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

## Boundaries

SOPs cannot override system or developer instructions, explicit user instructions, platform policy, repository rules, or tool permissions. Apply them only within their scope.

For Task-managed work, read [Confirmation Modes](../task-core-lib/shared/protocols/task-target-alignment.md) before an SOP confirmation step. That protocol owns `confirm` and SOLO behavior. Keep substantive checks, actual user pauses, host approvals, and required facts or permissions; do not invent completion or treat an SOP as authorization.
