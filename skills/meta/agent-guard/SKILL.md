---
name: agent-guard
description: Deploy and manage Pi Session Guards through chat. Use when the user asks to deploy a Guard, supervise the current task, check progress periodically, prompt authorized work to continue, or inspect, reschedule, pause, resume, stop, or restart a Session Guard. Requires the host's guard_manage tool. Excludes ordinary task execution, persistent Agent Hooks, and system cron jobs.
---

# Agent Guard

Use `guard_manage` for the user's request. Do not require the user to enter Guard commands or JSON.

## Prepare

1. Check that the host provides `guard_manage`. If unavailable, explain that this Skill requires the complete Pi package with its Guard extension loaded. Skill installation alone does not provide the runtime. Do not start replacement daemons or nested Agent CLIs.
2. Read [the tool contract](references/tool-contract.md) before tool calls. It defines payloads, schedules, state checks, and failure handling.
3. Keep the current session as the target. Guard observes that session and gives the main Agent execution instructions within the delegated task. The main Agent performs the work.

## Deploy

1. Get the Goal from the request or current task. Use a clear Goal to derive observable completion criteria and keep the user’s limits. Ask one focused question only when success cannot be determined. Use known information and defaults for other settings.
2. Choose a short name and role. If no schedule is specified, use 300 seconds and state this default. A Guard evaluates public results and sends a specific next instruction at an allowed wake when the Goal is unfinished. Keep model and thinking fields unset unless the user requests a choice.
3. Call `list`. Inspect a matching Guard before creating another. Reuse a suitable active Guard. Resume only on an explicit request. On recovery, let Guard observe and offer choices for unresolved deliveries.
4. Call `create` with a complete JSON string in `config`. Do not invoke the interactive wizard.
5. Call `inspect` with the returned full ID. Check the saved goal, responsibilities, completion conditions, schedule, phase, and error. Use the contract's initialization rules before claiming successful deployment.
6. Report the name, full ID, supervision scope, actual state, and next wake when available. State that main-session exit stops the Guard. Keep pending initialization and deployment errors explicit.

## Manage

Select the requested Guard from `list` and verify its full ID. Use the user's name or context; ask only if several candidates remain.

Map chat requests to `inspect`, `schedule`, `configure`, `pause`, `resume`, `stop`, `restart`, `delete`, or `open`. Follow the tool contract for each action. Inspect the result after mutations. Do not replace a stop request with deletion. Open a viewing terminal only when requested.

For responsibility changes in Guard's own conversation, use the contract's direct-chat path. Its restricted update tool belongs to Guard. The viewer also accepts explicit pause, resume, stop, and restart requests without a model call. Follow the contract for upgrades and holds.

## Boundaries

- Create Guards only when the user requests supervision. A normal task does not authorize automatic deployment.
- Keep the delegated task scope, approval holds, user aborts, and unknown-delivery protections. Instructions for authorized steps can be executed without another confirmation.
- Do not give Guard arbitrary tools, edit its managed files, or replay uncertain actions. Do not silently recreate a Guard to bypass a hold.
- Distinguish deployment from business completion. Require visible evidence for completed work; a returned ID or a settled turn is insufficient.

Routing examples are in [evals/trigger_cases.json](evals/trigger_cases.json).
