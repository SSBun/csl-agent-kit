---
name: agent-migration
description: Migrate Memory format and CSL Agent Kit storage when explicitly invoked. By default, execute both branches for the current workspace after checking the latest Memory structure and runtime support. Also supports explicit inventory, single-branch migration, conflict recovery, and interruption recovery. Excludes ordinary startup, routine maintenance, unrelated skills, and host settings.
---

# Agent Migration

Coordinate storage-path and Memory-format migration for old projects or user data. Activate an owning Task and follow its alignment protocol. Old paths, old versions, or detector results do not authorize migration.

## Default Execution and Scope

An explicit invocation, including a bare invocation, selects both branches for the current workspace unless the user limits the request:

- Memory system migration.
- `.csl-agent-kit` directory migration.

Keep one owning Task for this combined result. After required Task alignment, preflight and execute each applicable ready branch. Do not stop at inventory, a plan, or dry-run. Do not ask again which branch to execute.

Explicit limits take precedence. A read-only request permits no writes. A directory-only or Memory-only request does not authorize the other branch. Another workspace or user scope stays limited to that selected scope.

Loading this Skill, ordinary startup, or detecting old data is not explicit invocation. Do not start migration from those events. Honor a user request to inspect and stop.

## Preflight and Branches

Before any migration write, complete the [Memory target preflight](references/memory-migration.md#check-the-latest-target-structure). Read the latest available authoritative specification. Check store, entry, and index versions, scope layout, and installed upgrader/reader/writer support. Then inventory actual data. Do not infer the latest format from historical versions or directory names here.

Directory-only work still checks Memory source and recovery dependencies. It does not authorize Memory upgrade. Block affected items when dependencies cannot be verified.

Report each item as needing migration, ready, inapplicable, conflicting, or blocked. Do not combine both branches into one completion flag.

- **Directory paths:** Read the [storage contract](references/storage.md). Follow the process below. Existing target files do not prove reader/writer cutover. For the complete Task tree, also read [Task root migration](references/task-storage-migration.md). Use its verified handoff mechanism. Do not edit historical identities manually.
- **Memory system:** Follow [Memory migration](references/memory-migration.md). Use the current upgrader for supported old knowledge, format conversion, and the selected scope's index. Do not copy a second library yourself.
- **Combined work:** Check branch dependencies first. Memory conversion keeps current content only. It imports no old sources automatically and creates no backups or history. Generic directory migration retains its separate safeguards. Do not use them to preserve forbidden Memory history or recovery material. Verify already-current branches without migrating them. Complete unaffected work when another branch is blocked, but report partial completion.

## Boundaries

- The project target is `<workspace>/.csl-agent-kit/`. The user root is `$CSL_AGENT_KIT_HOME`, default `~/.csl-agent-kit/`. Project work does not authorize user or other-project changes.
- Migrate only verified Kit-owned content. Do not move the whole `.agents/` tree, Skill source, host discovery entries, third-party content, or files with uncertain ownership.
- This Skill coordinates work. It does not provide a generic directory migration CLI. For Memory, use the verified current-content converter. Preserve scope, locks, current hashes, and knowledge. Do not create history or recovery mechanisms.
- Generic backup and rollback rules below do not apply to Memory current-content conversion.
- Loading this Skill does not authorize installing or starting Hooks, or repeating a host's completed Memory upgrade. Preserve Task gates, user pauses, and conflict decisions. Check other workspaces before shared-service operations.

## Directory Migration

1. **Inventory:** Inspect the actual workspace, user root, sources, targets, symlinks, permissions, active writers, and references without writing. Cover every candidate category in the storage contract. Mark missing, migrated, conflicting, and unsupported items separately. Migrating only SOPs does not complete every category.
2. **Compatibility:** Check installed readers and writers for the target layout. Include relevant CLI, host discovery/injection, panels, recovery mechanisms, and background services. Stop unsupported items and state upgrade requirements. Do not hide incompatibility with dual writes, symlinks, or permanent old-path fallback.
3. **Manifest:** Save a Chinese manifest under target-root `migrations/<migration-id>/`. Record source, target, ownership evidence, type, size, SHA256, permissions, reference impact, and result per item. Keep directory-branch backups and logs there too. Exclude credentials and unnecessary private text. Include hidden files. Record symlinks without following them. Stay inside authorized roots. Without write access, do not migrate.
4. **Preview and alignment:** Show the exact scope, target conflicts, and source-cleanup consequences. Follow Task Target and the actual runtime mode. For identical content, still check associations and permissions. Never overwrite differing content or choose by modification time. Obtain the user's decision for material conflicts. SOLO cannot invent data-retention intent.
5. **Freeze writers:** Coordinate active tasks and background writers through supported pauses or locks. Without a safe pause, stop rather than terminate an independent service. If scope includes this migration Task or evidence, first verify Task core and host focus handoff support. Put post-migration record lookup and verification in the manifest. Missing support blocks the Task subtree. Do not skip active records and claim full migration. Recheck the manifest before copying. On drift, inventory again instead of using stale scope.
6. **Back up and copy:** Preserve recoverable source content and metadata. Copy first into a separate staging area inside the target root. Verify content, permissions, and types. Publish only through a verified atomic no-replace operation. A target created after the last check must cause failure. Do not use default overwriting rename. If the filesystem lacks that guarantee, stop publication. Record successes, failures, and unknowns. On failure, preserve sources and recovery material. Do not claim a cross-file transaction.
7. **References:** Change only authorized active configuration and mutable references in the manifest. Preserve internal relative structure. Do not recreate Task IDs, Topic associations, review reports, or snapshot identities. Never rewrite immutable history in bulk. If path-bound evidence lacks a valid component migration mechanism, stop that item and restore its original state.
8. **Verify cutover:** Use non-destructive checks to confirm actual readers and writers use the target. Check counts, hashes, permissions, indexes, links, Task/Topic associations, and evidence verification. Do not run unauthorized tests. Files or passing Skill checks alone do not prove runtime cutover.
9. **Cleanup and recovery:** After verification and the applicable destructive-action boundary, remove only verified source files in the manifest. Remove directories only when empty. Resume writers and check that old paths do not reappear. Preserve directory migration logs and recovery material without automatic expiry.

## Directory Recovery and Completion

On resume, read the manifest and inspect sources, staging, targets, and runtime state again. Do not retry blindly from logs. Verify matching items. Stop on conflicts or unknown external writes.

For rollback, pause relevant writers first. Compare data added after migration and preserve differences. Do not overwrite newer user changes with an old backup. Restore original data and reader/writer configuration, then verify. If safe rollback is unavailable, list unrecovered items, backups, and required decisions.

Complete only when every approved item is migrated and verified, without unresolved conflicts or broken references. Source cleanup must be known. Services must be restored without old-path writes. Recovery material must remain usable.

Report migrated, unmigrated, and retained items with reasons, evidence, and unperformed checks. Partial migration does not complete the whole Task.

Memory uses its own acceptance criteria, not the directory branch's old-source cleanup. Combined work reports each branch and its unresolved items. Success in one branch does not prove the other.

## Maintainer Validation

Run skill-quality after package changes. [Trigger cases](evals/trigger_cases.json) define routing. [Migration cases](evals/migration_cases.json) define default execution, preflight, and limited-scope expectations. Neither proves real migration safety or model behavior.

Keep storage contracts, Task consumers, and host registrations consistent. Do not present static checks as actual migration verification.
