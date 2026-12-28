---
legacy: true
task_id: preview-guard-goal-execution
reason: historical
source_sha256: a087ce0e827e009716b1c5c5e7ae0ba5adcf4d5c64d33caf02e4557dd8f34a95
---

# 在 Pi 浮窗预览新 Guard 执行流程

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 11:01)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/preview-guard-goal-execution/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/preview-guard-goal-execution/original.md)

```
# 在 Pi 浮窗预览新 Guard 执行流程

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 11:01) |
| Artifacts | [Artifacts](../artifacts/preview-guard-goal-execution/) |
| Kind | Task |

## Scope

在现有 `/guard-preview` 中实现[单页设计稿中的 Guard 面板](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html#panel)。使用独立样例数据验证交互。真实 Guard 的生命周期、执行器和派发由重写任务负责。

## Plan

1. 将旧预览改为可直接切换的状态样例和按顺序推进的事件回放。保留独立消息图册。
2. 浮窗、活动记录、预览摘要及状态栏共用当前样例状态。补充批次、唤醒时间及监督受阻原因。
3. 通过 Pi 真实交互模式核对状态、计时、布局及退出后的清理。

## Target
- [x] T1: /guard-preview 可在真实 Pi TUI 中检查单次目标执行与完成、Guard 评估事件、周期任务休眠与唤醒、监督受阻。
- [x] T2: 预览可显示当前事件进度与已记录活动，监督受阻时浮窗与预览状态栏显示同一个橙色 need_attention。
- [x] T3: 预览只操作样例数据，退出后清理预览状态和计时。

## Execution Log

### 001 — 改写预览并核对运行结果

预览复用 Guard 浮窗、消息呈现和状态命名。允许直接打开样例或按顺序播放事件。预览的摘要和状态栏订阅同一个样例状态。监督受阻使用独立的橙色样式，显示原因及恢复样例的控件。退出时取消回放并移除预览的状态栏和摘要。

实际使用 Pi 1.10.0 SDK 的互动模式和隔离终端，验证普通与全屏模式里的单次目标、事件、橙色受阻、周期休眠与唤醒、完成、旧消息图册和退出清理。五种宽度和五种高度在两种模式共检查 50 组。严格 TypeScript 检查以安装的 Pi 1.10.0 声明为准。未运行项目测试套件，也未向任何真实 Guard 或模型发起操作。

## Task Summary

**Pi 预览** [扩展](../../../pi/extensions/) 提供状态样例、模拟事件回放及统一的预览状态。复用定时器和消息显示所需的已加载 Pi 能力。

**Guard 浮窗** [组件](../../../pi/lib/) 可显示调用方提供的批次。此属性由预览场景提供。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用现有浮窗、状态图标和消息组件，以一个样例状态发布预览摘要和状态。 | 周期时间采用固定场景数据并用短延时回放。 |
| 稳定性 | S | Pi 1.10.0 实际交互验证两种 TUI 模式、布局、橙色和退出清理。严格类型检查通过。 | 使用隔离终端及样例数据。 |
| 完整性 | S | 单次目标和周期任务路径均可回放，受阻、完成及历史可直接查看，退出回放不会留下计时。 | 用户已运行的会话尚未重新加载扩展。 |

## Result

- T1: Pi 1.10.0 普通与全屏互动模式通过真实斜杠命令打开预览，观察到事件接收、评估、后续指令、单次目标完成、周期休眠至唤醒并开启下一批，以及监督受阻。两种模式均可用 /guard-preview blocked 直接打开受阻样例。
- T2: 两种模式验证浮窗按顺序显示事件、阻塞原因和恢复入口，Activity 可查看先前记录。捕获的真实 ANSI 输出确认浮窗与全屏状态栏或普通模式摘要使用相同橙色。宽高组合共核对 50 组。
- T3: 仅加载预览扩展和离线模型夹具。回放期间关闭后等待超过剩余回放时间，浮窗、摘要及状态栏没有再次显示，隔离目录没有 Guard 数据。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 变更限于离线预览及共享浮窗的可选批次字段。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/preview-guard-goal-execution/evidence/c97e2cd321efbb0b94ece717764f549909c5298ce5e7b212098da252d469ead3.json#c97e2cd321efbb0b94ece717764f549909c5298ce5e7b212098da252d469ead3
- Evidence: Pi SDK 1.10.0 普通和全屏交互观察、ANSI 颜色检查、严格 TypeScript、git diff --check。
- Result clarity: 用户授权在 Pi 预览中检查已迭代的面板、事件进度和橙色受阻状态。
- Bounded impact: 事件只走预览组件的样例数据，真实 Guard 不提供可选批次字段，也不接收预览命令。
- Low risk: 预览的计时器、状态栏和摘要在关闭时清理，不调用模型或 Guard IPC。
- Sufficient verification: 真实 Pi 互动模式验证命令、事件回放、显示与关闭清理。
- Task fingerprint: e5c0ffe3e6da689590aa91add9e93f47608e81d6e47b4ba05622255fe5deb2f0

## Verification

- Passed: 代码快照与已通过的 Pi 互动观察、严格 TypeScript 和差异检查一致。未运行项目测试套件。
```

## 范围

```
在现有 `/guard-preview` 中实现[单页设计稿中的 Guard 面板](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html#panel)。使用独立样例数据验证交互。真实 Guard 的生命周期、执行器和派发由重写任务负责。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "/guard-preview 可在真实 Pi TUI 中检查单次目标执行与完成、Guard 评估事件、周期任务休眠与唤醒、监督受阻。"
  },
  {
    "id": "t2",
    "description": "预览可显示当前事件进度与已记录活动，监督受阻时浮窗与预览状态栏显示同一个橙色 need_attention。"
  },
  {
    "id": "t3",
    "description": "预览只操作样例数据，退出后清理预览状态和计时。"
  }
]
```
