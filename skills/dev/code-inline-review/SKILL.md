---
name: code-inline-review
description: Add, maintain, or remove temporary source review notes only when the user explicitly requests this Skill or those notes. Group notes by logical change. Do not activate for ordinary coding, fixes, commits, or reviews. Excludes commit checks and Hook management.
---

# Code Inline Review

## Activation and Scope

Do not generate notes by default. Activate only on an explicit request, within the current authorized task. Keep the owning Task and its existing scope.

Disabling notes stops new notes. It does not request deletion of existing notes. Update or remove stale notes. Clean notes only when requested or when preparing a commit. Do not make one activation a global default.

## Generate and Maintain

Read [format and examples](references/comment-format.md) first. Group by logical intent, rather than Git hunks:

1. Give each group one main block. Explain its goal, context, approach, responsibility, and related blocks.
2. Give each related block the shared goal, its responsibility, and the main block ID. Add review points when needed.
3. Explain independent behavior, constraints, and trade-offs beside the change. Group mechanical forwarding and imports together. Whole-file or module deletion needs no separate note. Explain other deletions in the related block.
4. Keep only explanations inside each marked region. Keep business code outside. Preserve ordinary permanent comments.
5. Store only the current explanation. Discuss questions in chat. Update notes with code changes. Do not describe pending checks as verified.

Insert notes only in source that supports comments and manual maintenance. Exclude standard JSON, generated files, binaries, and uncertain syntax. Explain those changes in a related main block, chat, or PR description.

Do not place markers inside strings, template literals, docstrings, or at the end of business code lines.

## Cleanup

This Skill owns the notes' lifecycle. `commit-guard` owns commit checks and block diagnostics.

Notes may remain in the working tree when absent from the committed version. Do not clean unrelated notes merely to commit other files. Do not use `git add .` to replace partial staging choices.

For authorized cleanup:

1. Read working-tree and staged diffs. Identify the blocks to remove. First save explanations needed for a PR/MR in the owning Task's discussion artifact. Use its actual storage root. Keep that artifact out of source commits.
2. Run `node <skill-dir>/scripts/preview-clean.js <file>`. Read the original SHA-256, deletion ranges, and cleaned content from its JSON. This command only previews. It writes neither files nor the index.
3. Confirm each region is a real comment in its language and belongs to this task. Stop automatic cleanup for incomplete or nested markers, mismatched IDs, code, or unknown ownership. Report the location.
4. Reread the source and confirm it has not changed. Remove only the confirmed note regions with exact edits. Preserve all other bytes and ordinary comments. Compare the diff with the preview.
5. Stage only the authorized commit scope. Preserve existing partial staging. Do not restage whole files. Report uncertainty instead of guessing.

Before using saved explanations remotely, compare them with the actual commit. Then prepare the authorized PR/MR content. The first version does not publish comments or synchronize old notes automatically.

## Verify

Check that main and related IDs are searchable and consistent. Cleanup must remove only confirmed notes and preserve ordinary code. Working-tree notes may remain when absent from the commit.

Routing boundaries are in `evals/trigger_cases.json`. Run skill-quality after package maintenance.
