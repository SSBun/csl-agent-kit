---
description: Commit all local changes in this repository, grouped by concern
---
Commit all outstanding local changes in the current Git repository, across tasks and sessions. Inspect `git status --short --untracked-files=all`, `git diff --cached`, `git diff`, and the contents of new files. Include deletions and renames. Never force-add ignored files or commit secrets.

Make one focused commit per feature or concern using a clear Conventional Commit message. Include each concern's related `.csl-agent-kit` records, evidence, and reviews in the same commit. Split mixed files by hunk. Account for existing staged changes so other groups stay out of each commit. Review the exact diff for each commit before committing and verify the resulting commit afterward.

Keep commits local. Do not push, amend, or discard changes. If nothing changed, say so. Recheck Git status and report commit hashes, subjects, and any remaining changes with reasons.
