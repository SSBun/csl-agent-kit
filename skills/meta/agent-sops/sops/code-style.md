---
name: code-style
description: Apply language-specific code style references when writing, refactoring, or reviewing code organization and readability.
when_to_use: Use when writing, refactoring, or reviewing code style, file organization, local readability, or simple code smells; identify the language and read its matching style reference before editing.
version: 1.0
update_date: 2026-07-15
do_not_use_when:
  - The task is API naming, parameter labels, protocol design, associated types, or public API design.
  - The task is mainly about business rules, architecture, concurrency, error-handling strategy, or performance strategy.
alwaysApply: false
---

# SOP: Code Style

## 1. Purpose

Use the language's style reference, then follow established project conventions. Prefer clear, local code with little duplication. Do not reorder code mechanically.

## 2. Scope

Apply to code style, file organization, local readability, and simple code smells. Use language-specific defaults for properties, methods, imports, groups, and naming case.

Exclude API naming, labels, protocols, associated types, and public API design. Use the language's API design SOP for those tasks. Exclude business rules, architecture, concurrency, error handling strategy, and performance strategy.

## 3. Use

1. Identify the task's main language.
2. Read its style reference. If unavailable, inspect the target and nearby established style. Do not invent universal rules.
3. Before changing Swift structure, inspect the target and necessary direct callers. Check MARK groups, extensions, access control, and member order. `swift-style.md` covers file organization, not API naming or protocol design choices.
4. Treat references as defaults. Explicit project rules and stable local conventions take precedence.
5. Change only code touched by the task. Do not reorder unrelated areas for consistency.
6. Perform the minimum verification appropriate to the language and risk.

## 4. Rules

### Language References

- References define language-specific layout, naming, and local code-smell checks. Do not apply one language's rules to another.
- Present conventions as individual rules. Include minimal code only when needed to show exact syntax or layout. Examples are not required business implementations.
- Add a language reference only on an explicit request or an actual task need.

### Local Consistency

- Keep related state, behavior, and helpers close together.
- Reuse stable file structure and grouping. Do not create one-use organizational systems.
- If project conventions conflict with a reference, follow the project and explain the difference.

### Minimal Changes

- Every style change must serve this task.
- Add no unnecessary wrapper, helper, abstraction, or repeated state.
- Do not format, move, or rename without demonstrated value.

## 5. Conflicts

| Conflict | Action |
| --- | --- |
| Explicit project rules versus a language reference | Follow project rules. |
| Stable local style versus a reference | Follow local style. Expand scope only when the user requests uniformity. |
| Code style versus API design | Prefer clear calls and API design. Use the matching API design SOP. |
| No language reference | Follow the target and nearby files. Report the missing reference. |

## 6. Completion Criteria

- [ ] The language and matching reference are identified, or the missing reference is reported.
- [ ] The target and necessary nearby files were read.
- [ ] Rules from another language were not applied mechanically.
- [ ] Changes stay within this task's scope.
- [ ] No unnecessary wrapper, helper, or duplicate abstraction was added.
- [ ] Minimum relevant format, syntax, or authorized test verification was performed.

## 7. Language References

| Language | File |
| --- | --- |
| Swift | `references/code-style/swift-style.md` |
