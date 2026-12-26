---
name: agent-sops
description: Use when the user wants to list, create, inspect, or follow SOPs, procedures, playbooks, runbooks, workflow rules, or process documents. Also use when the user mentions "SOP", "procedure", "playbook", "runbook", "process doc", or "per our SOP".
---

# Agent SOPs

SOPs are operating procedures or judgment rules. Load an SOP only when it is necessary.

## Resolve and apply

- Identify an SOP by task intent, `name`, and `when_to_use`. Use available summaries and prompt-time candidates as leads. Do not treat them as proof of applicability.
- In Pi, use `sop_search` with a name, description phrase, alias, task, file path, or operation. An exact SOP name selects the highest-precedence version. A search without criteria lists one page of the catalog.
- Read the complete SOP before you apply it. If `do_not_use_when` also matches the task, exclude the SOP unless the user explicitly selects it.
- Execute the process or apply the judgment rules. Then check the completion criteria. Resolve material ambiguity before dependent actions. Follow the confirmation protocol below.

## Storage and precedence

For the same frontmatter `name`, select project first, then user, then built-in. List and route only the highest-precedence version.

Store SOP files flat in each scope directory. Discovery scans `.md` files in the scope directory. Discovery skips each `references` directory and each symbolic link. An SOP must start with valid YAML frontmatter. The frontmatter must contain non-empty string values for `name`, `description`, and `when_to_use`. Other Markdown files are not candidates. Names identify SOPs. Paths do not identify SOPs. Duplicate names in one scope cause a diagnostic with the conflicting paths. Duplicate names in one scope exclude that name at that scope, including lower-precedence versions. A unique higher-precedence definition can still override the conflict. The candidate loader and the summary script use the same discovery rules.

| Scope | Directory |
| --- | --- |
| Project | `<workspace>/.csl-agent-kit/sops/` |
| User | `$CSL_AGENT_KIT_HOME/sops/`, default `~/.csl-agent-kit/sops/` |
| Built-in | This Skill's `sops/` |

Follow the [storage contract](../agent-migration/references/storage.md). Project summaries and candidates read only the project directory above. They do not read `.agents/sops/`. Existing projects require migration after the store changes. Do not create duplicate old and new stores. Do not bypass runtime transition gates.

## Category governance

`category` is a controlled vocabulary. Existing SOP frontmatter is the only registry. Do not maintain or assume a separate list. Reuse an exact existing `category` value from the project, user, or built-in catalog when it fits the SOP.

- Do not create, derive, translate, pluralize, or rename a category automatically.
- When no existing category fits, stop. Ask the user to confirm an existing category or approve the exact new `category` value.
- Get explicit user approval before you add a new category. This requirement applies in SOLO mode also.
- Do not force an SOP into an unrelated category. If the user does not approve a category, leave `category` unset. The SOP then appears under General.

## Operations

Resolve relative resource paths from this Skill's directory.

- **List**: Run `scripts/sop-summaries.sh`, or inspect the directories above in precedence order. Show only `name`, `when_to_use`, `category`, and source path. Do not read complete bodies unless the user requests them or the current task needs them.
- **See `<name>`**: Search in precedence order. Prefer an exact filename, then the frontmatter `name`. Read the complete winning SOP and summarize it. Do not edit the SOP without a request.
- **Create**: Read [SOP maintenance](references/sop-maintenance.md). Then create the SOP in the applicable scope.
- **Learn**: Read [SOP maintenance](references/sop-maintenance.md). Then integrate reusable corrections into the applicable SOP or a same-name scope override.

## SOP body boundary

The body of each SOP contains only its domain process, judgment rules, exception handling, and domain completion criteria. The maintenance workflow performs common authoring and maintenance checks, including frontmatter validation, automatic discovery, storage directories, configuration synchronization, and backup commands. Do not copy these checks into each generated SOP body or completion checklist. Perform these checks during maintenance. Write a check in the body only when the operation is part of the SOP topic. Examples are a backup process or an SOP authoring guide. See [SOP maintenance](references/sop-maintenance.md) for the boundary.

## Boundaries

SOPs cannot override system instructions, developer instructions, explicit user instructions, platform policy, repository rules, or tool permissions. Apply an SOP only in its scope.

For Task-managed work, read [Confirmation Modes](../task-core-lib/shared/protocols/task-target-alignment.md) before an SOP confirmation step. That protocol owns `confirm` and SOLO behavior. Keep substantive checks, actual user pauses, host approvals, and required facts or permissions. Do not invent completion. Do not treat an SOP as authorization.
