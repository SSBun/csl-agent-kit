---
name: commit-guard
description: Check Agent Git commit content, explain blocked commits, or diagnose the built-in commit Hook. The current rule blocks temporary code-review notes in commits. Excludes note generation and cleanup, push scanning, secret scanning, and general code review.
---

# Commit Guard

## Responsibility

Own commit-content checks and block diagnostics. The built-in protection is enabled by default, independently of Skill invocation. Calling this Skill does not stage, commit, clean files, or change Hook settings.

Search complete staged content outside the repository-root `.csl-agent-kit/` directory. The reserved string joins `@code` and `-review` without a gap. Exempt the root directory and all its descendants to preserve task evidence and test material. Nested directories with that name and similar prefixes remain checked.

Any match in scope blocks the commit. This includes strings, line endings, document examples, and binary content. A comment prefix or complete begin/end block is not required.

Read [protection boundaries](references/commit-guard.md) for supported commands and limits. [check-commit.js](scripts/check-commit.js) is the sole checker. Passing does not prove code correctness, absence of secrets, or push safety.

## Check and Diagnose

1. Identify the actual repository, host, proposed command, and staged content. Working-tree notes may remain when the index is clean.
2. Use `agent-hooks` to inspect `inner:code-inline-review-commit` for that host. Check configuration, validation, and effective state. Valid configuration does not prove current-session loading or execution.
3. The Hook checks only visible `git commit` calls. A marker or incomplete check blocks the call with its location or failure reason. All other Git subcommands pass directly, including stash, merge, rebase, and aliases. A separate visible `git commit` in the same invocation still receives a check. The checker is read-only. It never executes the supplied commit command.
4. Explain a block and available repairs. If the user authorizes note cleanup, use `code-inline-review`. Do not duplicate its format, generation, or deletion algorithm.
5. After repair, check the actual index again. Stage and commit in separate sequential calls. Preserve partial staging. Do not bypass checks through wrappers, Hook disabling, or another entry point.

## Built-in Hook Integration

`inner:code-inline-review-commit` is this Skill's review-marker rule. Keep the historical ID for existing enable/disable settings. Its registration and thin entry script stay in Agent Hooks' managed directory. The entry script only calls this checker. Agent Hooks owns discovery, dispatch, and host adaptation, not the content rule.

Protection covers only Agent shell calls visible to CSL Hooks. It installs no native Git Hook. It checks neither external terminals/GUI nor `git push` history. Do not promise unimplemented data-leak prevention or remote enforcement.

## Verify

For maintenance, check index/working-tree separation, complete-file scanning, failure blocking, and the Hook call chain. Routing cases are in [trigger cases](evals/trigger_cases.json).

Run skill-quality after package changes. Static checks do not prove that a host has loaded or enforced the rule.
