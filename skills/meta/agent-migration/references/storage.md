# CSL Agent Kit Storage Contract

## Status and Scope

This file defines the target layout. It does not prove that every workspace or component has completed cutover.

The current Task runtime supports explicit handoff from the old root through a storage marker. See [Task root migration](task-storage-migration.md). Use the new root only after actual migration. Check installed versions and reader/writer support separately for other components. Task support does not prove their readiness.

Unmigrated workspaces retain their existing workflow. Do not create a second authority. Runtime support and a workspace's completed migration are separate observations.

Legacy Memory libraries are read-only by default. Explicit conversion applies only to the selected scope. It permanently removes old history, provenance, and recovery material, without backups. `agent-migration` coordinates preflight, runtime calls, and verification. Do not reimplement the upgrader. Memory authorization does not migrate Task, SOP, or other carriers.

Generic migration backups, manifests, and recovery rules do not apply to Memory current-content conversion. Do not preserve Memory history through a generic migration directory.

This contract covers Kit-owned persistent Task, Topic, archive, SOP, Rules, Hooks, Memory, configuration, and recovery data.

- Project data belongs under `<workspace>/.csl-agent-kit/`.
- User data belongs under `$CSL_AGENT_KIT_HOME/`, default `~/.csl-agent-kit/`.
- The environment override changes the user root, not the project root.

## Target Layout

| Data | Project path relative to the workspace | User path relative to the user root |
| --- | --- | --- |
| Task index | `.csl-agent-kit/tasks/tasks.md` | No additional user-level Task copy |
| Canonical Task records | `.csl-agent-kit/tasks/tasks/<id>.md` | Same restriction |
| Task artifacts and review evidence | `.csl-agent-kit/tasks/artifacts/<id>/` | Same restriction |
| Conversation archives | `.csl-agent-kit/tasks/conversations/` | Same restriction |
| Topic index and records | `.csl-agent-kit/tasks/topics.md`, `.csl-agent-kit/tasks/topics/` | No additional user-level Topic copy |
| Topic association recovery state | `.csl-agent-kit/tasks/topic-transactions/` | Same restriction |
| SOPs | `.csl-agent-kit/sops/` | `sops/` |
| Agent Rules | `.csl-agent-kit/agent-rules.md` | `agent-rules.md` |
| Hook rules and scripts | `.csl-agent-kit/hooks/` | `hooks/` |
| Memory | `.csl-agent-kit/memory/` | `memory/` |
| Migration manifests, logs, and recovery material | `.csl-agent-kit/migrations/<migration-id>/` | `migrations/<migration-id>/` |

Preserve the Task subtree's internal structure. Avoid unnecessary link rewrites. Machine-local project and session preferences remain in user-root `projects/` and `sessions/`. Do not move authorization settings into repository-controlled storage.

Changing a project Hook path does not grant execution permission. Metadata-only Hooks must remain metadata-only.

## Ownership and Exceptions

All content means Kit-owned data, not the entire workspace or `.agents` directory. Nearby third-party data, source, build output, and host settings are outside that ownership.

Distribution and host discovery entries remain in their native locations. These include:

- Package `skills/`, bundled SOPs, and rules.
- Plugin manifests and host-owned `AGENTS.md` / `CLAUDE.md`.
- Installed or project-source `.agents/skills/` entries.
- Host discovery paths such as `.agents/plugins/`.

Do not move the whole repository into the data root. New Kit persistent data must use the project or user root above. Do not create new data stores in workspace-root `tasks/` or `.agents/`.

## Transition and Migration

1. Old projects may still use `tasks/`, `.agents/sops/`, `.agents/agent-rules.md`, or `.agents/hooks/`. Treat these as migration sources, not new defaults.
2. Cut over only when relevant readers and writers are ready. Check Task core, Topic, SOP discovery, Rules injection, Hooks, archives, host task panels, and active background services. Documents, directories, or one successful command do not prove target support.
3. Preserve SOP precedence: project, then user, then built-in. Preserve Rules merge order and permission boundaries. With old and new copies, do not guess by modification time, merge automatically, or dual-write. Identify the actual runtime and associations. Let the user resolve material conflicts.
4. Use `agent-migration` for old projects. First prepare an exact manifest, ownership and conflict checks, and recovery material. Then execute only the approved scope. Routine Task startup must not trigger migration.
5. Preserve content, associations, historical evidence, and permissions. Verify references and integrity before source cleanup. Do not rewrite immutable evidence in bulk. Path-bound hashes and snapshots need the owning component's explicit migration mechanism. Without it, block that item.
6. Until runtime cutover, this workspace's active tasks keep their existing storage. Do not bypass the Task CLI, rewrite history, or move concurrent tasks to match this document.

## Acceptance Boundaries

- Skills and contracts agree on target paths and state the actual runtime status.
- Source and host discovery entries remain in place. Old records are migration inputs, without bulk rewriting.
- Migration supports preview, interruption recovery, conflict protection, and failure rollback where applicable.
- Report specification changes, runtime support, and a workspace's actual migration separately. None proves the others.
