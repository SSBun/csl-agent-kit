---
legacy: true
task_id: unify-guard-overlay
reason: historical
source_sha256: 6acf32f56324340f14fef9abbfc4173ce9791ab0de8f4d3c97d01030112c530d
---

# 正式 Guard 与预览共享新版监督面板

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 20:10)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/unify-guard-overlay/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/unify-guard-overlay/original.md)

```
# 正式 Guard 与预览共享新版监督面板

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 20:10) |
| Kind | Task |

## Plan

1. 从监督快照读取真实条件和复查期限，补充同一范围内的自报数量。
2. 合并正式与预览的展示、状态和补全，保留独立命令和权限判断。
3. 以隔离的会话和预览场景进行离屏渲染与交互核验。

## Execution Log

### 001 — 数据路径

核对 Core 快照、客户端 onMetadata 和 GuardChat。条件与期限已到快照，累计报告目前只供模型评估。正式入口按控制权筛选命令，保留此边界。当前工具无独立子代理。

### 002 — 统一与核验

共享浮窗、进度格式、徽标和命令菜单。正式快照按 Guard、运行代次、协议和批次读取数量。隔离账本读取返回 8，仅剩旧代记录时返回 null。修复窄屏提示泄漏预览命令。

Pi 1.10.0 离屏渲染正式 440 组、预览 360 组，尺寸与光标检查通过，正式画面无预览标记或命令。核对倒计时、只读候选、Pause、Settings、Evidence、Return to main 和预览操作。

## Task Summary

**展示** [浮窗](../../../pi/lib/guard-overlay.ts) 统一四页、紧凑布局和补全。正式与模拟操作保留各自入口。

**数据** [快照](../../../bin/guards/core.js) 提供单独的自报数量，[进度](../../../pi/lib/guard-presentation.ts) 展示判据、来源和缺失状态。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 两个入口共用浮窗和进度格式 | 命令和场景各自维护 |
| 稳定性 | B | 800 组离屏渲染与权限检查 | 未运行多进程监督 |
| 完整性 | B | 两个入口、证据、重试、缺失数据与交互均已核对 | 未做独立评审 |

## Target

- [x] T1: 正式 Guard 与预览共享新版布局、进度、证据、状态、消息和补全交互。正式面板使用真实数据与操作，预览保持隔离，验证关键场景。

## Result

- T1: 正式与预览共用四页，已通过日志 002 的离屏和隔离数据检查。
- Review gate: Skipped — [no-subagent] 当前 Pi 会话无 subagent 或 workflowScript 派发工具，仅提供审查配置查询。未派发独立评审。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 涉及正式监督快照与输入控制
- Snapshot: a88187b35d73cf99621c70e1b3eb143276592368a22cc9e613192781c5340d00
- Evidence: 日志 002，800 组离屏渲染与隔离账本检查
- Task fingerprint: 8c3ca2535120924f2ef4bd19508b1af6a1e143bc3f49ba6921181dceb3bfceee

## Verification

- Passed: 正式聊天和预览依赖的严格 TypeScript 检查、扩展和后端语法检查、差异检查、800 组离屏渲染通过。未运行项目测试或真实派发。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "正式 Guard 与预览共享新版布局、进度、证据、状态、消息和补全交互。正式面板使用真实数据与操作，预览保持隔离，验证关键场景。"
  }
]
```
