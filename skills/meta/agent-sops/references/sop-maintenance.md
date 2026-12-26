# SOP Authoring and Maintenance

Read this guide before you create an SOP or integrate a learned update into an SOP. The [Skill entry](../SKILL.md) defines lookup precedence, directories, and confirmation behavior. Do not repeat those definitions here.

## Core concepts

- **Process SOP**: Describes a process with a stable order. Includes confirmation points, exception handling, and completion conditions.
- **Rule SOP**: Describes rules for judgment, design, review, or naming. Includes check order, trade-offs, conflict handling, and completion checks.
- **Read and write scopes**: To read, select the highest-precedence version with the same name. To write, select the writable scope that matches the knowledge ownership. These scopes can be different. When necessary, create a same-name override and keep the applicable base rules.

## File specification

Each SOP must start with YAML frontmatter. The frontmatter must contain at least these fields:

```yaml
---
name: deploy-production
description: Deploy the production service safely.
when_to_use: Use when deploying the production service or investigating production deploy failures.
---
```

Use kebab-case for `name`. Write the required metadata in English. Keep `description` short. Use one sentence in `when_to_use` to specify when the SOP applies. This field guides automatic selection and appears in summaries.

Add optional fields when they are necessary:

```yaml
version: 1.0
update_date: 2026-07-08
do_not_use_when:
  - Use another SOP when uploading releases or publishing remote artifacts.
globs:
  - "**/*.swift"
aliases:
  - production rollout
  - production release
category: engineering
alwaysApply: false
```

Use `do_not_use_when` to exclude adjacent but inapplicable requests. The entry rules define match handling.

`category` is the only classification field for flat storage. It groups SOPs in SOP lists and browsers. Do not use directory hierarchy to express categories. To change a category, change only `category`. Do not move the SOP file. An SOP without this field appears under General.

`category` is a controlled vocabulary. The frontmatter of existing SOPs is the only source. Do not maintain an additional registry. Before you create or modify an SOP:

- Read the existing `category` values in the accessible project, user, and built-in SOPs. Reuse only an exact existing value.
- Do not automatically create, derive, translate, pluralize, or rename a category. Do not substitute a similar category.
- When no existing category fits, stop. Tell the user the candidates. Ask the user to select an existing category or approve the exact new `category` value.
- Get explicit user confirmation before you create a new category. SOLO or automatic confirmation does not replace this confirmation.
- Do not put an SOP in a category that does not match it. If the user does not approve a category, leave `category` unset. The SOP then appears under General.

## Routing field authoring

Automatic candidates use keywords from `name`, `when_to_use`, and `globs`. In Pi, explicit `sop_search` queries also match description phrases and optional `aliases`. Use aliases for short, distinct terms that users search for. Include terms in other languages when necessary.

- Use specific and distinguishable product, component, technology, format, or platform names.
- Prefer terms that users write in real requests. An exact `name` match has the highest score. Words in a hyphenated name also contribute to the score.
- Do not depend on generic words such as `use`, `when`, `project`, `file`, `build`, or `用于`. The scoring can filter these words or give them a low score.
- Put distinguishable terms of adjacent SOPs in exclusion conditions. Then an overlapping request can trigger the exclusion score.
- Describe the trigger condition in one natural sentence. Do not accumulate keywords.
- When the scope changes, update the routing fields. Remove aliases that no longer apply.

## Boundary between SOP bodies and maintenance checks

An SOP body is for the person who executes the domain task. Keep the domain process, judgment rules, exception handling, related references, and domain completion criteria. The completion checklist verifies the domain task. For example, a component design SOP checks layout, interaction, and accessibility.

The author performs the file specification, routing checks, and documentation maintenance completion conditions in this guide. Do not copy them into each SOP as common sections or checklists. Do not add a common "SOP maintenance completion standard". Do not put frontmatter validation, nested discovery, SOP storage directories, configuration synchronization, or backup commands into domain acceptance. State reference images and parameter sources in the applicable body text.

Maintenance requirements remain applicable. The author must check references, discovery, and storage synchronization as applicable. The author must record the results and limits in the task record or delivery report. Do not repeat these requirements in the body. Repetition does not replace the maintenance operations.

Keep these operations in the body only when the operations are the SOP topic. Examples are backup commands in a backup SOP or frontmatter rules in an SOP authoring guide. Decide by whether the domain task needs the content. Do not decide only by whether all SOP maintenance uses the content.

## Create

1. Identify `name`, `description`, `when_to_use`, storage scope, applicability, process or rules, exception handling, and references from the user request and known context. Put project-specific content in the project scope. Put cross-project content in the user scope.
2. When a required name, trigger condition, or scope is not clear, follow the confirmation protocol in the entry link. In `confirm` mode, ask for missing information. In SOLO mode, select in-scope operations from evidence. If necessary facts or permissions are missing, report the specific blocker. Do not guess.
3. Select Process or Rule. Read the applicable [process example](process-sop-example.md) or [rule example](rule-sop-example.md). Use only the structure and quality. Do not copy unrelated domain facts.
4. Write the domain body and domain completion conditions. Then check the documentation maintenance completion conditions below. Do not mix the two. Name the file `<name>.md` and write it directly in the selected scope directory. Use the `category` field for grouping. Reuse only an exact existing category value. When no category fits, follow the category governance rules and wait for user confirmation. Do not create a category or force a category without approval. Do not write a built-in SOP unless the user explicitly requests a package change.

## Learn and update

1. Extract only reusable operational errors, omissions, user corrections, review findings, or judgment rules. Do not record one-time preferences.
2. Select the ownership scope first. Then find a matching SOP in the precedence order from the entry. When the target writable scope has a match, update it directly. When the match is in a different scope, create or update a same-name override in the target scope. Keep the applicable base rules. When there is no match, add the SOP through the create process.
3. Integrate the lesson directly into the applicable rules or steps. Do not add a separate `Lessons` section. When the scope changes, update the matching fields.
4. A project update is available in the current workspace. A user-level update appears in the next session start summary. Use the latest file when you read a complete SOP. Do not treat an old summary as the latest body.

## Documentation maintenance completion conditions (for authors)

The maintenance workflow performs these checks. Do not copy them into the common sections or acceptance items of the target SOP.

- [ ] The required frontmatter fields are valid. The name is clear. The description is short. The trigger condition is specific.
- [ ] `category` reuses an exact existing category value, or the user explicitly approved a new category. When no category fits, the author did not create a category or force a category without approval.
- [ ] Add exclusion conditions when necessary to prevent overlap with adjacent SOPs.
- [ ] The body states the scope and the out-of-scope cases.
- [ ] The body and domain completion checklist do not contain common SOP authoring, discovery, or synchronization requirements. Applicable topic-specific exceptions are clear.
- [ ] A Process SOP contains executable steps, confirmation points, specific exception handling, and completion conditions.
- [ ] A Rule SOP contains the use order, rule groups, conflict handling, and completion checks.
- [ ] Confirmation points for destructive, remote, release, delete, or overwrite actions follow the shared confirmation protocol. Required checks remain after a rewrite.
- [ ] Exception handling states a specific action. It does not only say "ask the user".
- [ ] Completion conditions use a checkbox list. Reference links and storage locations are valid.
- [ ] The update scope is correct. Unauthorized versions did not change. Applicable base rules are still present.
