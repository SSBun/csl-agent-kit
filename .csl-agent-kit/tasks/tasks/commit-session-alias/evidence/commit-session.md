---
description: Commit only changes related to all tasks worked on in this session
---
Commit all outstanding changes in the current Git repository attributable to tasks worked on in this session, including completed tasks and subtasks. Reconstruct the full task list from this conversation, session task links, and task records. Go beyond the focused task. Do not infer ownership from timestamps, staging, or filenames alone.

Inspect `git status --short --untracked-files=all`, `git diff --cached`, `git diff`, and new file contents. Match each change, including deletions and renames, to task evidence. Include related `.csl-agent-kit` records, evidence, and reviews with the work. Never force-add ignored files or commit secrets.

Make one focused commit per feature or concern using a clear Conventional Commit message. Preserve unrelated staged and unstaged changes in their original states. Select exact paths or hunks, isolating the commit from unrelated staged content. Never stage the entire repository. If attribution or separation is uncertain, leave that change untouched and report it. If nothing qualifies, make no commit.

Review the exact diff for each commit before committing and verify the resulting commit afterward. Do not push, amend, or discard changes. Recheck Git status and both diffs against the original inventory. Report hashes, subjects, tasks covered, and any skipped or unresolved changes.
