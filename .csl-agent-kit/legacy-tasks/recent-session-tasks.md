---
legacy: true
task_id: recent-session-tasks
reason: historical
source_sha256: 1fc7946f65d328a2445e05f3ff14814bf14c7a974a75a2ff14f0c03869d767a1
---

# 空闲时展示本会话最近三个任务

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 20:08)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/recent-session-tasks/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/recent-session-tasks/original.md)

```
# 空闲时展示本会话最近三个任务

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 20:08) |
| Artifacts | [Artifacts](../artifacts/recent-session-tasks/) |
| Kind | Task |

## Target
- [x] T1: 无运行中聚焦任务时按当前会话最近聚焦顺序显示最多三个不同任务及状态，支持点击详情，保留运行视图

## Plan

读取当前分支焦点记录，按最近顺序去重，关联现有索引并核对分支切换、点击和运行视图。

## Execution Log

### 001 — 范围

用会话 csl-task-focus 事件表示接手任务，保留明确清空之前的历史。当前分支无记录不从工作区补齐。

### 002 — 核对

隔离任务索引与 Pi 1.10.0 原生容器模拟：分支历史中重复的 t5、已移除 ID 和再次聚焦 t2，显示 t5、t2、t4。单击第二行直达 t2。清空焦点保留历史，空分支隐藏，恢复 t0 后展示原运行步骤。严格类型检查通过。

## Task Summary

**空闲面板** [任务扩展](../../../pi/extensions/csl-task-overlay.ts) 按当前分支的焦点历史显示最近三项，不增加存储。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 沿用焦点与索引 | 仅已聚焦记录 |
| 稳定性 | A | 模拟树切换、清空、去重 | 非真实终端 |
| 完整性 | A | 最近三项、点击和运行回归 | 不含其他分支 |

## Result

- T1: 当前分支三项去重、状态和点击，空分支隐藏与运行恢复均模拟通过
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 只读空闲行列表
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/recent-session-tasks/evidence/fdb223c6fc232d1802d0b099f8276148ad9fd1e5cb877aa937246da39c72c75e.json#fdb223c6fc232d1802d0b099f8276148ad9fd1e5cb877aa937246da39c72c75e
- Evidence: 日志 002
- Result clarity: 按最近焦点排序
- Bounded impact: 复用任务组件和现有点击命中，仅空闲时启用
- Low risk: 不更改焦点、存储和调度
- Sufficient verification: 原生容器模拟与类型核对
- Task fingerprint: 53b60d9d49128cccb50a8a24785cc7737bebbde28bdf964ca77ef043e9a3034b

## Verification

- Passed: 快照后严格类型和分支模拟通过，未运行单测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "无运行中聚焦任务时按当前会话最近聚焦顺序显示最多三个不同任务及状态，支持点击详情，保留运行视图"
  }
]
```
