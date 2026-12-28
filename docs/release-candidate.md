# CSL Agent Kit · Candidate release notes

This guide covers the 5.2.0 source tree. The version in the manifest does not identify a published build. Check `npm view @ssbun/csl-agent-kit version` first. The 5.0.0 registry package lacks the Guard, Memory, Settings and Subagent extensions. Its task commands can differ. The instructions below use a local checkout.

## What changes for a Pi user

- Return to a project and open `/tasks` to inspect saved work across sessions. Opening a record does not restart an interrupted process.
- Use `/tasks artifacts` to find task documents. Check the original decision and evidence before resuming work.
- Use `/csl-settings` for review preferences. Required independent reviews must finish before task completion. A failed attempt calls for a retry or a blocked task.
- Use `/guard` for supervision while Pi runs. Closing Pi stops scheduling. Subagents and reviews can incur additional model charges.

## Before you install

Use an isolated Pi profile and a disposable project without private data. Install Pi first. The CLI declares Node.js 18 as its minimum. For this walkthrough use Node.js 22.19 or later with native SQLite and curl. Local embeddings also use the optional `node-llama-cpp` dependency.

Memory defaults to on. On supported macOS and Linux systems a model download of about 639 MB can start during installation or at the first project session. Local records and queues use plain text. Visible exchanges and project evidence can reach the configured memory formation provider. To skip only embeddings, set `CSL_MEMORY_EMBEDDING=0`. This leaves memory formation enabled.

## Try a task across two sessions

Run these commands in a POSIX shell at the root of a trusted checkout. Keep the export active for both sessions. This example disables Memory. Pi still uses your configured coding model, and Task still saves project records.

```sh
export CSL_MEMORY_ENABLED=0
npm ci
pi install .
pi list
mkdir -p ../csl-first-task
cd ../csl-first-task
pi
```

1. Ask Pi to “Plan a CSV export. Record the decision to keep JSON output unchanged. Do not edit product files.”
2. Open `/tasks` and note the task title and status. Confirm that the decision appears in the record before closing Pi.
3. Start `pi` again in the same directory. Open `/tasks` and select that title. Check the goal, status and JSON decision against the first session. You can now decide whether to proceed.

If the task is missing, verify the project directory and check `pi list` for duplicate or outdated packages. Run `/reload` after changing extensions. If the command is missing, check extension load errors before recreating the task.

## Which task needs your decision?

Try the [three-task walkthrough (Chinese)](three-tasks.md) from the source checkout. It creates a disposable project with two blocked tasks and an independent fix in progress. Find the open question about CSV column order, then look up why JSON must stay unchanged. The CLI creates sample records without model calls. No agents run in the background.

## Remove the integration

Run `pi list` and use `pi remove <source>` with the exact source it shows. For a separate global npm installation, run `npm uninstall -g @ssbun/csl-agent-kit`. Removing a package or disabling memory does not erase existing records. Inspect the project's `.csl-agent-kit/` and the user data root (`CSL_AGENT_KIT_HOME` or `~/.csl-agent-kit/`). Back up wanted records before removing any disposable data. Other projects can share the user data root.

## Verification scope

A local package inspection covered the extension files, a CLI installation preview, disabled memory status and task retrieval in a second CLI process. Installation scripts and optional dependencies were disabled for that check. The interactive walkthrough, default model download, reviewer execution and Guard scheduling still need a clean Pi run before public release.
