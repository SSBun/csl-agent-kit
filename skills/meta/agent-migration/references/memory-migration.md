# Memory System Conversion

Coordinate explicit Memory format conversion. Read [agent-memory](../../agent-memory/SKILL.md) for writes and the [storage contract](storage.md) for data boundaries.

The current format keeps valid knowledge only. It retains no history, provenance audits, tombstones, reviews, or recovery copies. Unlike generic directory migration, this branch creates no backups or permanent conversion logs.

## Check the Latest Target Structure

1. Read the latest available [Memory description](../../../../docs/memory.md) and agent-memory contract. Check the installed CLI and `bin/memory/store.js`, `recall-index.js`, `migration.js`, and `cli.js`. Newer documents do not prove installed support. Do not install a replacement automatically.
2. The current target uses store/service protocol 5. Knowledge files contain only title, summary, and dated cases. Filenames provide identity. Both scopes use entries and one current index, with schema `csl-memory-index/v4`. Version metadata belongs in that index, not a separate `.format.json`.
3. Check the actual scope, all current bodies, old formats, history paths, pending writes, and locks. Legacy libraries are readable but read-only by default. Startup and background maintenance do not authorize upgrades. Project requests exclude user scope and other projects.
4. Check writer compatibility. Stop the shared old service at an idle boundary, without interrupting other workspaces' batches. Old Pi modules need a full restart. Cross-version hot reload is unsupported. Do not let old writers use the new format.

## Preview and Execute

Use installed `csl-agent-kit memory`. If absent, first verify package `../../../../bin/csl-agent-kit.js`. Only then use `node <absolute-path> memory`.

```text
<memory-cli> service status
<memory-cli> paths --scope project --workspace <workspace>
<memory-cli> upgrade --dry-run --scope project --workspace <workspace>
<memory-cli> index-status --scope project --workspace <workspace>
```

Dry-run is read-only. It reports current entry identities, hashes, actions, counts, and old paths, without copying bodies.

State that old history, provenance, tombstones, proposals, and recovery material will be deleted permanently. Follow existing authorization and the current Task mode. Do not request the same accepted branch authorization again. Stop at preview for read-only requests.

Before execution, validate dates and budgets for all valid bodies. Stop affected items for unknown formats, unresolved old pending records, active or unidentified old locks, or incomplete knowledge conversion. Do not discard conditions, invent dates, or truncate knowledge to pass checks.

```text
<memory-cli> upgrade --scope project --workspace <workspace>
```

Use `upgrade --input <JSON-file>` for a manually prepared put array for old paragraphs. Preserve `id/operation/expected.hash/content`. It accepts only replacements for existing valid legacy entries in the selected scope.

The upgrader validates every hash, date, and budget before its first write. It rejects unknown or duplicate IDs, non-put operations, stale hashes, and current-format entries. The caller verifies dates and meaning first. The upgrader does not invent dates or merge automatically.

Do not combine `--input` with `--dry-run`. Do not retain input as history or recovery material. The programming equivalent is `migration.upgrade({...scopeOptions, prepared: puts})`. For programmatic calls, you can also build the input entirely in memory.

The upgrader removes only known old internal paths in the selected Memory root. It neither imports old Context/Lessons nor scans Task attachments or external directories.

For separately requested cleanup of Memory history copies, identify exact Memory-owned files first. Do not delete unrelated Task records, user data, or other projects. Do not migrate copies selected for deletion.

Do not save before/after bodies, provenance manifests, reviews, or recovery images elsewhere. Verification evidence keeps only necessary counts, current content identities, and limitations.

## Failure and Acceptance

Conversion is not a multi-file transaction. It provides no rollback or restore. After failure, inspect actual files and identify entries still in the old format. A missing response does not prove no write occurred. Do not overwrite new knowledge with old backups.

Within the original authorization, recheck and continue where safe. Stop unknown conflicts. Rebuild a stale index from current entries with reindex, without historical recovery.

Verify:

- Valid file counts and title/summary/case meaning are preserved.
- Old fields are absent.
- The current index covers all current files and matches their hashes.
- Selected old directories are removed.
- Unauthorized scopes retain their file hashes.

Do not keep old bodies merely for comparison. Budget, syntax, and structure checks do not prove semantic completeness. Report actual comparisons and unperformed checks separately.

Check runtime protocol 5 and removal of history/recovery interfaces. Legacy read-only scopes must remain searchable. Before resuming background work, check pending queues and model-call boundaries. Do not make extra model calls for acceptance.

The user must fully exit and restart Pi with old modules. Do not close their foreground automatically. A background restart does not activate the foreground version.

Report converted scope, permanent deletions, retained unauthorized data, current index/service status, and required activation steps. No recovery material is an intended result here. Do not apply generic directory-backup acceptance criteria.
