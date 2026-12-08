---
name: swift-api-naming-review
description: Review Swift API naming, argument labels, documentation comments, and overload choices.
when_to_use: Use when designing or reviewing Swift API naming, argument labels, documentation comments, or overload choices.
version: 1.0
update_date: 2026-07-08
globs:
  - "**/*.swift"
do_not_use_when:
  - Only formatting Swift files, sorting imports, or organizing file layout.
  - The task is mainly about concurrency models, error handling strategy, or performance implementation details.
alwaysApply: false
---

# SOP: Swift API Naming Review

## 1. Purpose

Review Swift APIs for clear meaning at call sites. Do not sacrifice readability for shorter names.

## 2. Scope

Apply to new or changed Swift declarations. Check methods, properties, argument labels, protocols, associated types, documentation comments, and overloads.

Exclude pure formatting, import order, file organization, and access-control style. Exclude concurrency models, error handling strategy, and performance details.

## 3. Use

1. Identify the changed API declarations.
2. Find at least one real call site. If none exists, construct a minimal usage example first.
3. Apply only rule groups relevant to this change.
4. Resolve conflicts in this order: call-site clarity, official conventions, project style, then brevity.
5. Verify the completion criteria.

## 4. Rule Groups

### Call-Site Clarity

- Calls must show the object, action, parameter roles, and return meaning.
- Rename APIs that require reading the declaration to understand the call.
- Do not sacrifice meaning to save characters.

### Parameters and Labels

- Name parameters by role, not type.
- Give weak types such as `String`, `Int`, `Any`, and `AnyObject` clear role names.
- Give defaulted parameters clear labels. Their omission must not make calls ambiguous.

### Documentation

- Every public or shared API must support a short one-sentence summary.
- If the summary needs a long explanation, prefer redesigning the API.
- State the complexity of computed properties that are not O(1).

### Overloads

- Share a base name only for matching semantics or clearly distinct domains.
- Do not distinguish overloads only by return type.
- If `Any`, `AnyObject`, or unconstrained generics cause ambiguity, use more specific names.

## 5. Conflicts

| Conflict | Action |
| --- | --- |
| Official conventions versus project style | Prefer official conventions. Project style is secondary. |
| Valid syntax but misleading calls | Follow call-site meaning and rename. |
| Brevity versus clarity | Choose clarity. |
| No concise summary is possible | Redesign the API. Do not hide problems in long comments. |

## 6. Completion Criteria

- [ ] At least one real or minimal call site was checked.
- [ ] API names express roles and semantics, rather than only types.
- [ ] Argument labels make call sites unambiguous.
- [ ] A one-sentence summary explains the API.
- [ ] Overloads do not rely on return types or weak-type inference.
