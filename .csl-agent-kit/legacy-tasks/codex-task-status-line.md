---
legacy: true
task_id: codex-task-status-line
reason: historical
source_sha256: 6331b6dfa97d9881857c0129363604d25004d123a5fe924f84e968872cbf04a1
---

# 为 Codex 创建任务感知状态栏

**归档原因**　历史导入记录　·　**原状态**　In Progress (2026-10-14 17:32)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/codex-task-status-line/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/codex-task-status-line/original.md)

```
# 为 Codex 创建任务感知状态栏

| Field | Value |
| --- | --- |
| Status | In Progress (2026-10-14 17:32) |
| Kind | Task |

## Target

- [ ] T1: Codex TUI 的底部状态区域能持续显示当前 CSL Task 的身份、状态与可用进度信息，体验上对应 Pi 的 Task panel。
- [ ] T2: 该能力可从当前项目安装或启用，并附有可复现的配置说明。

## Scope

- Include a Codex-native status-line integration that reflects canonical CSL Task state.
- Do not silently substitute Codex thread state or `update_plan` progress for canonical Task state.
- Do not modify the user's global Codex configuration merely for verification.

## Plan

1. Confirm the supported Codex status-line and plugin extension boundaries.
2. Resolve whether to ship a supported built-in approximation or maintain a custom Codex build for exact canonical Task state.
3. Implement, document, and verify the selected integration path.

## Decisions

- Codex 0.162.1 accepts only built-in `tui.status_line` identifiers; plugins cannot register a custom footer renderer or file-backed item.
- The built-in `task-progress` item reports only the latest `update_plan` checklist count, not `tasks/tasks.md` state.
```

## 范围

```
- Include a Codex-native status-line integration that reflects canonical CSL Task state.
- Do not silently substitute Codex thread state or `update_plan` progress for canonical Task state.
- Do not modify the user's global Codex configuration merely for verification.
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Codex TUI 的底部状态区域能持续显示当前 CSL Task 的身份、状态与可用进度信息，体验上对应 Pi 的 Task panel。"
  },
  {
    "id": "t2",
    "description": "该能力可从当前项目安装或启用，并附有可复现的配置说明。"
  }
]
```
