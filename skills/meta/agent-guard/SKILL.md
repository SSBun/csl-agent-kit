---
name: agent-guard
description: Deploy and manage Pi Session Guards through chat. Use when the user asks to deploy a Guard, supervise the current task, check progress periodically, prompt authorized work to continue, or inspect, reschedule, pause, resume, stop, or restart a Session Guard. Requires the host's guard_manage tool. Excludes ordinary task execution, persistent Agent Hooks, and system cron jobs.
---

# Agent Guard

Use the main conversation for all requests. The embedded controller runs in the main session. Goal assessments run a fresh read-only `evaluator` subagent through the session model registry. Do not launch a daemon or a replacement Agent.

1. Check for `guard_manage` and a persistent main session. Read the [tool contract](references/tool-contract.md) before using it. If the tool is absent, report the missing Pi extension.
2. Use `list` and inspect matching records. Preserve pauses, unresolved deliveries, authorization boundaries and the user's original constraints. Never create a second plan to bypass a hold.
3. Select `goal` for milestone and final assessment with automatic remediation. Select `loop` for independent scheduled tasks with or without a success quota. For explicit supervision requests, identify the final objective, each batch, schedule, stop conditions and a supported verification source. Ask only for material missing information. Refuse to weaken an unsupported verification requirement.
4. Submit the plan as a JSON string. Use the full Guard ID for changes. Inspect the saved plan and status after changes. Report the ID, scope, next due time, limits and any hold. A created plan does not prove completion.
5. During automatic work, follow the original authorization and task workflow. Do not change Guard settings. Record a hold with `guard_record_progress` if blocked. Do not repeat uncertain side effects.

Keep routine monitoring and recovery in the runtime. Use normal independent task review when required. A successful tool call proves only that operation. Never report external success from a click or an Agent's own claim.

See [routing examples](evals/trigger_cases.json).
