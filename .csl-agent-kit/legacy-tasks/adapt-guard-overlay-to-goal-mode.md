---
legacy: true
task_id: adapt-guard-overlay-to-goal-mode
reason: historical
source_sha256: 41bb6547a1cb964fbc371f6d6c4a1b469d0854ca5254f561d050a8a0533f0a4c
---

# 让 Guard 浮窗以 Goal 和当前推进状态为中心

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 00:07)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/adapt-guard-overlay-to-goal-mode/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/adapt-guard-overlay-to-goal-mode/original.md)

```
# 让 Guard 浮窗以 Goal 和当前推进状态为中心

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 00:07) |
| Artifacts | [Artifacts](../artifacts/adapt-guard-overlay-to-goal-mode/) |
| Kind | Task |

## Target
- [x] T1: 真实 Guard 浮窗优先展示已保存的 Goal、当前监督状态和下一次检查或恢复复查，保留实际等待、暂停及完成的区别。
- [x] T2: 默认页面便于直接与 Guard 讨论 Goal 和下一步。可查看完成判据、最近活动及配置。模型、角色等技术信息留在配置页。
- [x] T3: 预览保留样例，使用同样的布局呈现设定目标、推进、恢复复查和完成。浮窗现有聊天、命令和监督运行保持可用。

## Decisions

按用户要求先在 `/guard-preview` 验证布局。保留三个现有标签页，顶部重点显示 Goal、状态和实际时间。Configuration 上部显示完整 Goal、完成判据和职责，下部显示模型等设置。预览用 `/sample` 切换样例状态。

## Execution Log

### 001 — 预览验证

先通过共享浮窗的可选头部验证预览版，保持当时真实入口的旧布局。隔离 Pi 1.9.0 验证样例状态、窄高窗口、配置和活动页，确认预览没有创建真实 Guard。

### 002 — 接入真实数据

预览通过后，真实入口切换到同一头部，原样接入目标审批、运行时复查时刻与现有监督状态。守护进程只增加展示数据和必要的状态通知，继续使用现有重试时机判定。检查真实 IPC 生命周期、Goal 聊天、控制和派发，并再次验证预览。TypeScript、Node 语法和差异检查通过。未运行项目测试套件，生产会话未重载。[预览观察](../artifacts/adapt-guard-overlay-to-goal-mode/evidence/preview-observations.json) · [真实浮窗观察](../artifacts/adapt-guard-overlay-to-goal-mode/evidence/live-observations.json)

## Task Summary

**Guard 浮窗** [Pi](../../../pi/) 让预览和真实浮窗使用同一个 Goal 头部，把技术设置与完整完成判据放进 Configuration。

**状态数据** [Guard 运行时](../../../bin/guards/) 将原有目标状态、评估状态和复查时间提供给浮窗，派发仍由现有监督逻辑决定。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 两个入口共享一个头部。复查时间复用运行时重试原因。 | 样例状态由预览自行构造。 |
| Stability | A | 实际 Pi 及 Unix IPC 覆盖审批、恢复、配置、派发和窄窗口。类型和语法检查通过。 | 隔离环境使用本地模型和 Pi 1.9.0，生产尚未重载。 |
| Completeness | S | 预览与真实浮窗均覆盖验收状态和操作。 | 重查时间取自新版 daemon，旧 daemon 仍能提供常规计划时间。 |

## Result

- T1: 隔离真实 Guard 显示实际 Goal、检查及复查时间，区分真实审批、暂停和核验完成。见 live-observations.json。
- T2: 实际键鼠验证默认 Conversation、Configuration 内完成判据与模型、Activity 可用。见两份观察记录。
- T3: 预览先验证七种样例状态且不创建真实 Guard。真实入口和预览共用布局，窄窗口、Goal 对话、派发保护及再继续均通过隔离观察。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅调整浮窗布局及展示层元数据。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/adapt-guard-overlay-to-goal-mode/evidence/8df8823bc5f36cc24fa23f96e671df3bdc701d1dffd98ec17da0731948df0ce3.json#8df8823bc5f36cc24fa23f96e671df3bdc701d1dffd98ec17da0731948df0ce3
- Evidence: preview-observations.json 与 live-observations.json 记录预览和真实入口测试性观察。
- Result clarity: 用户已确认 Goal 优先、聊天为默认页和技术参数下移，且要求先改预览。
- Bounded impact: 布局来自两个 TUI 入口的共享组件，守护进程改动为发布展示数据和复用原重试时间。
- Low risk: 没有改变命令授权、派发时机和重试决定，窄窗口保留键盘控制。
- Sufficient verification: 真实 Pi 1.9.0 与本地模型观察覆盖状态、设置、实际审批、恢复和派发，TypeScript 与语法检查通过。
- Task fingerprint: bb8444f476893774732a8c6096602c359d3fb4603a5ad7529c88c4d804cabd28

## Verification

- Passed: 源码快照与已通过的显示、IPC、语法和类型检查一致。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "真实 Guard 浮窗优先展示已保存的 Goal、当前监督状态和下一次检查或恢复复查，保留实际等待、暂停及完成的区别。"
  },
  {
    "id": "t2",
    "description": "默认页面便于直接与 Guard 讨论 Goal 和下一步。可查看完成判据、最近活动及配置。模型、角色等技术信息留在配置页。"
  },
  {
    "id": "t3",
    "description": "预览保留样例，使用同样的布局呈现设定目标、推进、恢复复查和完成。浮窗现有聊天、命令和监督运行保持可用。"
  }
]
```
