---
name: agent-guard
description: Create and manage a single Pi Guard mission through main chat. Use for Goal supervision, recurring Loop runs, progress checks, scheduling, status, history, pause, resume, stop and reconciliation. Requires guard_manage. Excludes ordinary task execution, architecture discussion, persistent Agent Hooks and system cron.
---

# Agent Guard

Use only the user's direct main chat request. Read the [tool contract](references/tool-contract.md) before management. Check for a persistent session and `guard_manage`. Report missing capabilities. Do not start workers or other sessions.

1. Read `current`. Pending, running, paused and blocked missions all reserve the session. Do not replace or queue work. If a mission exists, explain its state. Stop only on explicit instruction. For an explicit replacement, confirm the previous mission has left the slot before creating the new one.
2. Select Goal for one review-locked Task with independent milestone and final assessment. Select Loop for independent scheduled Tasks. Preserve user scope, schedule, limits and permissions. Combine a schedule and an objective for Hybrid supervision. Never require the user to manage IDs.
3. Apply the requested change and inspect the saved result. Report the current status, next time, limits and any required intervention. Use history after termination. The `/guard` panel is read-only.
4. During an automatic attempt, follow the Task workflow. Never manage Guard. Diagnose errors. For confirmed unrecoverable failure without uncertain effects, cancel the Loop Task or block the Goal Task with a reason. For uncertain effects or missing authorization, use `task_action` to block the assigned Task with a reason, then report impact and safe next steps without further tools. Never repeat uncertain writes.

See [routing examples](evals/trigger_cases.json).
