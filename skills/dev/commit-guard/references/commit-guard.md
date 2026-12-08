# Commit Protection Boundaries

`commit-guard` owns the checker and rule semantics. The default-enabled `inner:code-inline-review-commit` rule uses Agent Hooks' `before-tool` / `run-script` event. Preserve its historical ID and existing enable/disable settings.

Registration and the thin entry script stay in Agent Hooks' managed directory. The entry calls this Skill's `scripts/check-commit.js`. Protection does not depend on any Skill invocation. Inspect actual host status through the Agent Hooks CLI. After updating the Pi extension, use `/reload` or restart the session.

## Decision Rules

Parse only limited arguments for visible `git commit` calls. Pass all other Git subcommands directly. Never execute supplied shell text to probe its effect.

Supported staged workflows include `git -C <directory> commit -m <message>`, `-F`, and `--amend --no-edit`.

Scan complete index file contents, including unchanged lines, outside repository-root `.csl-agent-kit/`. Calls from a subdirectory use the same scope. Exempt that root directory and all descendants to preserve task evidence and test material. Nested namesakes and similar prefixes remain checked.

Join `@code` and `-review` without a gap to form the reserved string. Search it as a case-sensitive fixed string. Reject any match, regardless of comment syntax, file type, or complete begin/end markers.

| Condition | Behavior |
| --- | --- |
| The index is clean, but working-tree or untracked files contain notes | Allow. Do not clean the working tree. |
| Staged content under repository-root `.csl-agent-kit/` contains the reserved string | Exempt the content from marker checks. Preserve it. |
| Any other index location contains the reserved string | Block and report the absolute path and line. This includes strings, line endings, document examples, and binaries. |
| Conflicts, Git failure, timeout, or excessive checker output prevent completion | Block and explain that the check is incomplete. |
| `commit -a`, path commits, interactive staging, or compound commands contain `git commit` | Block. Require explicit staging and a separate commit. |
| A commit call uses environment prefixes, conditionals, redirects, or variable expansion | Block. Require explicit staging and a separate commit. Check visible commits after a here-document terminator too. |
| Any Git subcommand other than `commit`, including stash, merge, rebase, cherry-pick, revert, am, and aliases | Allow without checking whether it creates commits. Arguments, wrappers, and compound forms do not change this exemption. A separate visible `git commit` still receives a check. |

The Hook changes neither files, index, Git configuration, nor hooksPath. It does not clean or restage content. Ask the user to repair a problem, or obtain explicit authorization for Agent cleanup. Do not retry another wrapper to bypass a block.

## Hosts and Failures

Pi's `tool_call` forwards the checker block to the host. Codex and Claude Code use native PreToolUse return codes.

With `on-error: block`, checker launch failure, timeout, and nonzero exit also block the call. Other ordinary scripts retain their existing best-effort behavior.

Repair corrupt rule sources or enable settings before claiming active protection. Old host code, disabled rules, missing plugins, and calls outside the relevant tool have no protection guarantee.

An external control plane can use `csl-agent-kit agent-hooks disable inner:code-inline-review-commit` for recovery. The Agent must not disable the rule to finish a commit.

## Limits

This is an Agent pre-commit check. It is neither a Git server check nor an operating-system sandbox. External terminals and GUI calls are not checked.

The check cannot prove arbitrary Python, Node, or shell scripts are safe. It also cannot inspect hidden shell functions, remote tools, or extensions that invoke Git privately. Agents must call Git directly and must not use these paths to bypass protection.

No cross-process lock spans the check and Git's actual commit creation. Never stage or modify the index in parallel with a commit. Other processes must not change the index during the check. Native Git Hooks can also change content.

The first version does not claim to remove those races or prevent every malicious bypass. Strong enforcement across clients and concurrent writers needs separate Git/CI checks.

The marker is a reserved protocol. Apart from repository-root `.csl-agent-kit/`, every identical string blocks, even when it is not an actual review note. Use placeholders, escapes, or split strings in protocol code, documents, and fixtures. No other file or extension is exempt.

`code-inline-review` owns note generation, maintenance, and authorized cleanup. This checker only matches the complete reserved string in staged bytes. It does not detect natural-language notes without markers, or encoded or altered strings. Never remove or alter markers to smuggle temporary notes into a commit.

The current version checks neither `git push` history, secrets, nor general code quality. Passing a commit check provides no evidence for those checks.
