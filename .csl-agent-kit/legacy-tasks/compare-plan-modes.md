---
legacy: true
task_id: compare-plan-modes
reason: historical
source_sha256: d0d90c69fb25ace8e2447d90fa4c50e544b3aef71e47443df1b6a8137701c1df
---

# 主流 Agent 规划模式与 task-plan 优化路线

**归档原因**　历史导入记录　·　**原状态**　Pending (2026-12-15 10:43)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/compare-plan-modes/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/compare-plan-modes/original.md)

```
# 主流 Agent 规划模式与 task-plan 优化路线

| Field | Value |
| --- | --- |
| Status | Pending (2026-12-15 10:43) |
| Kind | Plan |

## Scope

比较四个代表性产品的官方说明与当前仓库规划协议。仅研究与路线建议，不更改产品，不做市场排名。

## Target

- [ ] T1: 依据主流编程 Agent 官方材料对比本仓库 task-plan，提供简短且可验收的优化路线。

## Decisions

保留一份任务记录、规划只读边界及显式执行授权。规划阶段与确认偏好分开。优先跨宿主文本交互，再增强 Pi 展示。

## Plan

1. P0 在交付摘要中派生待决策或可执行提示，列出目标、关键选择、验证和未决问题。以存在和不存在阻断决策的两个场景验证，均不改产品文件。
2. P1 支持修改、稍后继续、开始实施。反馈更新原记录并只展示差异。验收修改后不执行，显式开始后复用同一任务并应用既有对齐规则。
3. P2 在恢复时复核计划依赖的关键事实，变化只提示受影响步骤。用跨会话恢复、依赖变更及无关变更验证。Pi 复用任务视图，其他宿主保留文本入口。

## Execution Log

### 001 — 资料与结论

核对 [Codex](https://developers.openai.com/codex/learn/best-practices/)、[Claude Code](https://code.claude.com/docs/en/permission-modes)、[Cursor](https://cursor.com/help/ai-features/plan-mode)、[VS Code Copilot](https://code.visualstudio.com/docs/agents/run/planning)。分别关注显式规划入口、权限提示、编辑保存、反馈与实施交接。本地 [task-plan](../../../skills/meta/task-plan/SKILL.md) 已规定同记录交接与 Pending，当前任务视图按生命周期分组。建议补充可见的准备程度和修订操作。未实测外部客户端。
```

## 范围

```
比较四个代表性产品的官方说明与当前仓库规划协议。仅研究与路线建议，不更改产品，不做市场排名。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "依据主流编程 Agent 官方材料对比本仓库 task-plan，提供简短且可验收的优化路线。"
  }
]
```
