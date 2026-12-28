---
legacy: true
task_id: promote-guard-overlay-design
proposal_id: guard-execution-system
reason: historical
source_sha256: de33ee0f587a3d14eb99a20e4a60f78bf72069ede0eb7b9855b8d40f09f63531
---

# 将新版 Guard 浮窗接入正式 Pi 入口

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 11:54)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/promote-guard-overlay-design/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/promote-guard-overlay-design/original.md)

```
# 将新版 Guard 浮窗接入正式 Pi 入口

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 11:54) |
| Artifacts | [Artifacts](../artifacts/promote-guard-overlay-design/) |
| Kind | Task |

## Scope

将 [Guard 执行架构中的面板设计](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html#panel) 应用到本机 Pi 的真实 Guard 浮窗。使用现有包路径和授权入口。

## Target
- [x] T1: 本机 Pi 正式 /guard 浮窗使用审阅过的新版布局，固定显示目标、状态、当前活动和下一步；周期目标显示实际批次与唤醒时间。
- [x] T2: 真实 Guard 的对话页可见事件处理过程，橙色 need_attention 提供阻塞原因及下一步；原有查看、输入和控制入口可用。
- [x] T3: 正式本机 Pi 安装直接加载新版浮窗，并通过隔离的实际 Pi 会话验证。

## Plan

1. 让真实浮窗和预览共用版式，以各自的状态提供 Goal、当前活动、下一步和批次。
2. 用真实 Pi Guard 的正常入口核对事件、受阻操作、周期唤醒、设置与草稿。
3. 核对本机安装路径和现有会话刷新边界。

## Execution Log

### 001 — 正式入口接入并验证

Pi 的用户包直接指向本仓库，`./pi/extensions` 是包清单中的扩展入口。真实浮窗和预览使用同一渲染器。正式浮窗接入 Goal、Status、Now、Next、周期批次及快照唤醒时间。对话事件显示时间，受阻提供返回主会话控件。设置和活动可用键盘切换，未发送草稿保留在 Guard 会话对象中。

在隔离的 Pi 1.10.0 全屏与普通模式，用正式 `/guard chat` 检查浮窗打开期间的实际指令、评估到完成、橙色受阻、返回主会话、周期等待到下一批和草稿重开。两种模式各核对 25 组宽高，严格 TypeScript 与差异检查通过。运行采用本机确定性模型替身。现有用户会话的扩展运行时尚未重载。

## Task Summary

**共享浮窗** [Pi 界面](../../../pi/lib/) 固定呈现目标、状态、当前活动和下一步，根据快照展示周期批次和已安排的唤醒。真实对话显示有时间的事件记录、恢复入口及保留的草稿。

**预览与使用说明** [Pi](../../../pi/) 预览用同一渲染字段，正式说明更新为当前浮窗的标签和操作。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 统一正式浮窗与预览的版式字段，沿用当前快照、消息滚动和控制方法。 | 上下游状态依赖已接通的 Guard Core。 |
| 稳定性 | A | 实际 Pi 普通与全屏互动覆盖事件、指令、定时和返回。严格类型通过。 | 使用本地模型与隔离进程，当前用户会话未重载。 |
| 完整性 | A | 正式 Pi 包直接引用本地代码，实际 Guard 入口经两种模式检查。 | 已运行会话在 Pi 空闲时重载后使用新扩展。 |

## Topic

- Schema: task-topic/v1
- Reference: self:guard-execution-system
- Repository: local
- Revision: ea0a6bf6da4faaee66b15f02b8c2edc7b9c25bd16d16a48b746cf1dc3ff2c35b
- Applies: G1、G4 的正式浮窗呈现与交互
- Mode: implementation

## Result

- T1: Pi 1.10.0 两种终端模式通过正式 /guard chat 观察 Goal、Status、Now、Next。周期任务等待时显示快照中的实际唤醒时间，派发后在原浮窗显示下一批。
- T2: 真实模型替身驱动事件从评估到完成及受阻。橙色状态正确，返回主会话、活动和设置可用，未发送草稿在重开时恢复。
- T3: Pi 用户包及扩展入口均指向已更新的工作区。隔离正式入口、严格类型、差异检查通过。当前已打开会话尚未重载。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 界面版式、只读状态呈现和现有控件布置，未改变核心执行命令。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/promote-guard-overlay-design/evidence/afb0ae93330bd8756de3f6de167ff802c8a9ca3611af1cff9fa7109e74238282.json#afb0ae93330bd8756de3f6de167ff802c8a9ca3611af1cff9fa7109e74238282
- Evidence: Pi 1.10.0 实际互动入口、两种模式的 50 组宽高、TypeScript 和差异检查。
- Result clarity: 沿用当前 Topic 与已核对预览中的布局、事件和状态要求。
- Bounded impact: 范围是共享渲染器、正式浮窗及预览的字段映射和操作可用性。
- Low risk: 不改 Guard 生命周期、配置持久化或派发权限，浮窗关闭沿用已有关闭流程。
- Sufficient verification: 在两种正式 TUI 模式核对真实查看端的指令、受阻、计划时刻、操作和草稿。
- Task fingerprint: b4d45f129bb434ee1724073f21350562ff17b424b39dfe87ade80a90f3b7f7f8

## Verification

- Passed: 确认安装路径、当前快照和已通过的观察相符。未运行项目测试套件。
```

## 范围

```
将 [Guard 执行架构中的面板设计](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html#panel) 应用到本机 Pi 的真实 Guard 浮窗。使用现有包路径和授权入口。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "本机 Pi 正式 /guard 浮窗使用审阅过的新版布局，固定显示目标、状态、当前活动和下一步；周期目标显示实际批次与唤醒时间。"
  },
  {
    "id": "t2",
    "description": "真实 Guard 的对话页可见事件处理过程，橙色 need_attention 提供阻塞原因及下一步；原有查看、输入和控制入口可用。"
  },
  {
    "id": "t3",
    "description": "正式本机 Pi 安装直接加载新版浮窗，并通过隔离的实际 Pi 会话验证。"
  }
]
```
