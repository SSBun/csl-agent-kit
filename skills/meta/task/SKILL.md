---
name: task
description: Understand and route the CSL Agent Kit task system and its core concepts. Use for concrete outcomes and file changes. Read task-execute for one outcome, task-plan for planning, or task-queue for ordered outcomes. Skip simple factual answers and open-ended conversation.
---

# Task

A Task represents one independently acceptable outcome. Its canonical record owns the goal, scope, current plan, decisions, progress, evidence, and completion state. Keep one owner for the same outcome; overlapping files or components do not make two outcomes the same task.

## Core Concepts

- **Target:** stable, observable acceptance conditions. Targets describe results and preserved boundaries, not implementation steps. A stored Target or task status does not grant execution permission.
- **Plan:** the current route to the result. Keep significant discoveries in the Execution Log and observed acceptance evidence in Result. Recheck actual artifacts when resuming.
- **Lifecycle:** Pending, In Progress, In Review, Paused, Blocked, Cancelled, and Completed. Paused saves a recoverable stopping point; Blocked names an actual obstacle. Review gates are separate from task status.
- **Completion:** every Target needs current evidence, the applicable review gate, and final verification. Required review survives interruption and changes; stale evidence cannot support completion.
- **Queue:** ordered tasks with their own acceptance conditions and a parent integration outcome. Completed children do not prove integration.
- **Topic:** an optional persistent specification shared by related tasks. Membership is independent of Queue order and never grants execution permission.

## Select the Operating Skill

Read the selected Skill before task-directed exploration, clarification, delegation, or edits. It owns activation, focus, alignment, commands, record details, and completion. Do not preload unrelated skills.

| Requested outcome | Read |
| --- | --- |
| Execute, investigate, resume, pause, cancel, verify, or complete one outcome | [task-execute](../task-execute/SKILL.md) |
| Prepare a plan for later execution | [task-plan](../task-plan/SKILL.md) |
| Execute multiple independently acceptable outcomes in order | [task-queue](../task-queue/SKILL.md) |
| Return one review pass without remediation | [task-review](../task-review/SKILL.md) |
| Maintain shared requirements across tasks | [task-topic](../task-topic/SKILL.md) |
| Inspect or change the confirmation preference | [task-mode](../task-mode/SKILL.md) |
| Stress-test a decision through questions | [task-grill](../task-grill/SKILL.md) |

The record is authoritative; its index is navigation. Operating skills use the shared CLI at the active storage root. Ordinary task work never migrates or rewrites unrelated records.

Maintainers validate this package with `skill-quality`; routing examples are in [evals/trigger_cases.json](evals/trigger_cases.json).
