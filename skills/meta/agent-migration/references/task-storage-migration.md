# Task Root Migration

Move the complete old Task tree to the workspace's unified data root. Do not reorganize it or upgrade/rewrite Memory at the same time. Keep old Task Context/Lessons in the tree as historical sources, without reimporting them.

Follow the main Skill's authorization, writer coordination, manifest, and compatibility requirements.

## Existing Component Support

- `csl-tasks/shared/lib/task-storage.js` resolves paths for Task core, Topic, evidence, archives, and the Pi panel.
- Unmigrated workspaces keep their old Task root. Do not migrate other projects implicitly. If the target exists without a valid cutover marker, fail. Do not choose between copies automatically.
- `.csl-agent-kit/task-storage.json` records `migrating` or `unified`, with the relative manifest path and digest. Migration rejects ordinary Task access. After cutover, use only the new root. If the old index reappears, stop without fallback or dual writes.
- Resolve historical `tasks/...` references as logical identities through the new root. Do not retain old paths or symlinks. New snapshot references use actual unified-root relative paths.

## Commands and Steps

Resolve `../../csl-tasks/shared/scripts/migrate-task-storage.js` relative to this reference. Verify its actual absolute path and version first.

```text
node <script> prepare <workspace> <migration-id>
node <script> apply <workspace> <migration-id>
node <script> rollback <workspace> <migration-id>
```

1. Confirm coordinated writer pauses and no active Task write lock. Pi must load the new panel and path module. New `task_focus` returns `storageSchema: csl-task-storage/v1` and `storageRoot`. If the tool lacks them, ask the user to reload or restart Pi first. Do not move data and assume the old tool follows.
2. `prepare` writes backups. It is not read-only preview. It creates a manifest, independent original backup, and staging tree under unified-root `migrations/<migration-id>/`. Use an unused ID. Back up first, then verify source bytes and permissions remain unchanged. Do not overwrite a failed preparation. Reinspect and use a new ID.
3. Record relative source/target paths, type sets, sizes, permissions, before/after hashes, and mutable Task fingerprints. Repair only Task/Topic Markdown links affected by root depth. Preserve historical artifacts, review reports, and snapshots byte-for-byte. Never edit the manifest to bypass evidence checks. If link repair changes Topic Scope, Spec Context, Decisions, or Dependencies, `prepare` refuses publication. `apply` checks this again before moving the source. Resolve that case through an explicit specification-identity migration design. Do not rewrite Revision or old specification snapshots to pass.
4. Show the exact scope and recovery location. After the safety boundary is satisfied, run `apply`. It rechecks sources and preparation, sets the frozen marker, and uses kernel-level atomic no-replace rename. It preserves the original tree and publishes staging. It verifies the complete file set, permissions, and hashes before committing `unified`. These steps are not a cross-file transaction.
5. After interruption, inspect the marker and actual trees first. Resume `apply` only with the same matching manifest. `rollback` supports only incomplete migration still matching that manifest. It preserves backups and restores the old original tree. It must not overwrite newly added data with backups. Completed migration needs a separate inventory before any later rollback.
6. Verify CLI access/resume of the current Task, index consistency, and Task/Topic associations. Check panel titles, progress, links, focus location, and archive writes in the new root. Verify every historical evidence file's bytes. An old review applies only to its original content. Migration evidence does not authorize a new review.

## Links and Evidence

Keep internal Task structure unchanged, so internal relative links usually remain valid. Recalculate cross-tree links from each new document location.

A pure mutable-record link change preserves its original fingerprint only through the migration manifest. Any other change invalidates old assessment. Historical snapshots can use migration mappings only from a previously registered manifest and exact matching conversion hashes. A moved file alone is not an exemption from content drift.

Preserve immutable artifacts and their original path identities. Locate historical old paths through the manifest. Do not promise automatic repair in arbitrary external Markdown viewers.

Retain migration manifests and backups long-term. Do not remove old recovery material automatically.
