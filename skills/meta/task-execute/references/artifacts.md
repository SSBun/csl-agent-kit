# Task Artifacts

Persist a task-owned file only when the user requests a durable deliverable or necessary evidence has no better authoritative location. Use the active runtime root; the target layout is `.csl-agent-kit/tasks/artifacts/<task-id>/<category>/<name>`.

| Category | Purpose |
| --- | --- |
| discussions | User-visible discussion or synthesis. |
| specs | Requested RFCs, PRDs, ADRs, designs, implementation or migration plans. |
| reports | Requested research, analysis, or audit reports. |
| reviews | Immutable per-pass task-review feedback. |
| evidence | Necessary logs, screenshots, benchmarks, and raw observations that cannot be represented by a concise evidence line or external link. |

Create only the needed category. A file's stable purpose determines its category; draft, accepted, completed, or superseded status does not move it. Keep source, configuration, and authoritative project documentation at their normal locations. Link task-owned files with `../artifacts/<task-id>/<category>/<name>` instead of copying their contents into the record. Never store private reasoning, role exchanges, secrets, unnecessary private data, or full tool transcripts.

When the directory exists, the core adds a metadata Artifacts link on creation or the next lifecycle write, including same-state resume. After saving an artifact, perform the next normal lifecycle update before handoff. Read-only commands do not refresh this field. Missing/non-directory paths omit it; removing the directory removes it on the next write. Do not create empty directories or backfill unrelated records.

The generated navigation field is excluded from the review fingerprint. It does not replace per-artifact evidence links or exempt substantive record edits from normal `sync` invalidation.

Material intentionally shared across future tasks of an established Topic belongs in that Topic's Resources index and `resources/` directory. Link existing authoritative documents in place; use `task-topic` for normative/reference and version rules. Task-specific logs, screenshots, and review evidence stay with their owning task. Do not create a Topic solely for storage or automatically move historical artifacts.
