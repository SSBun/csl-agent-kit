---
legacy: true
task_id: guard-preview-message-gallery
reason: historical
source_sha256: 0206ed4d5fce0824a95b403265fdc205a13e51efe20f43f9eed90fa56952ba5c
---

# Guard 终端原型多类型消息样例

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-10 13:28)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-preview-message-gallery/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-preview-message-gallery/original.md)

```
# Guard 终端原型多类型消息样例

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-10 13:28) |
| Artifacts | [Artifacts](../artifacts/guard-preview-message-gallery/) |
| Kind | Task |

## Scope

扩充现有 `/guard-preview` 的模拟消息；保持全英文、固定顶部、独立消息滚动和输入，不连接模型、MCP 或真实 Guard。权限、附件、运行中和流式内容均为明确标记的展示样例。

## Target
- [x] T1: 在现有英文 Guard 终端原型中展示可区分的多类型模拟消息，覆盖对话、thinking、工具调用及结果、MCP 调用、运行中、错误、权限等待和系统事件，保留固定顶部与滚动输入，不执行真实调用。

## Plan

1. 用结构化示例数据覆盖常见消息及状态，增加类型化呈现。
2. 通过当前 Pi SDK 观察完整消息集、恢复样例及原有交互，并核对类型和尺寸。
3. 保存证据与使用提示，完成交付。

## Decisions

沿用已确认终端原型并按用户要求扩充样例。新建独立示例数据模块；展示层根据消息类型使用图标、英文类型标签、语义配色和详情缩进。默认从样例开头显示，`/samples` 恢复整套消息。只显示合成 thinking 文本，不读取或展示模型私有推理。

## Execution Log

### 001 — 消息集与展示实现

新增结构化模拟消息，涵盖用户和助手对话、thinking、工具调用和结果、MCP 成功及运行中及失败、进度、权限等待、错误、重试、取消、附件、重连、流式片段、截断输出、上下文压缩、分派回执和最终摘要。所有外部动作均为静态示例。新增 `/samples` 恢复消息集；保留现有控制和配置路径。下一步通过宿主交互观察核对全部样例及回归边界。

### 002 — 宿主观察与类型检查通过

当前 Pi 1.9.0 的实际 InteractiveMode 通过合成终端输入逐页浏览 23 条样例，观察到所有类型标签，以及 RUNNING、STREAMING、TRUNCATED、COMPACTED 和 DELIVERED 状态。核对权限和 thinking 的示例说明。`/samples` 恢复 23 条消息并从开头显示，移除临时输入生成的消息。原有恢复、周期及 thinking 修改、输入反馈、分页固定顶部、标签、全屏 SGR 点击、停止、普通模式键盘、窗口尺寸安全降级及关闭后主输入框草稿与上下文保留均通过。观察脚本初次混用 52 列手动渲染和实际浮层宽度，导致重排改变滚动观察；统一为实际宽度后通过。

针对当前宿主声明的严格 TypeScript 检查通过；`git diff --check` 通过。没有运行单元测试或项目测试套件，没有真实模型、MCP 或 Guard 调用。验证使用隔离合成终端，尚未在用户可见终端加载。证据见 [observations.json](../artifacts/guard-preview-message-gallery/evidence/observations.json) 和 [逐页呈现](../artifacts/guard-preview-message-gallery/evidence/gallery-pages.txt)。

## Task Summary

**Guard 预览呈现**：[pi/extensions](../../../pi/extensions/) 为现有终端原型增加类型标签、状态、元数据及详情块，增加 `/samples` 恢复入口，默认从完整样例开头显示。

**模拟消息数据**：[pi/lib](../../../pi/lib/) 新增 `guard-preview-messages.ts`，集中维护 23 条明确标注为虚构的多类型消息，包含工具、MCP、权限、失败和系统事件，不连接任何服务。

**观察证据**：[evidence](../artifacts/guard-preview-message-gallery/evidence/) 保存当前宿主的交互观察脚本、逐页输出和结构化结果。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| Simplicity | S | 一个示例数据模块和现有呈现函数，无外部依赖或业务适配层。 | 新类型仍需在数据类型和呈现映射中同步维护。 |
| Stability | A | 当前宿主类型检查和逐页交互观察通过，固定顶部、配置、输入和关闭行为保留。 | 使用合成终端；其他宿主版本及终端主题未全面验证。 |
| Completeness | S | 23 条样例涵盖用户指定的工具与 MCP，以及其他常见类型和状态，且已逐页观察。 | 运行中、流式、权限和附件为静态样例；不代表实际服务或文件。 |

## Result

- T1: 当前 Pi 1.9.0 InteractiveMode 逐页观察 23 条英文模拟消息，覆盖对话、thinking、工具调用及结果、MCP 成功/运行中/失败、权限、错误、重试、取消、附件、流式、截断、上下文压缩、回执和摘要；/samples 恢复完整消息集；固定顶部、滚动和输入保留。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 独立预览的固定样例与类型呈现扩充，不进入真实工具、MCP 或 Guard 路径。
- Snapshot: pi/extensions/csl-guard-preview.ts sha256:97451ce257272183b927f52e9d0c628dc14a8b6a25294d40c1caa03da1f09e06; pi/lib/guard-preview-messages.ts sha256:ba9f3d6b0d5e2985e7180234a5593a695ec23b8a25dd4b0ed9f1c78c26a3c935; observations.json sha256:49cfecbc2dfcf846cb02fb1a8284aeee69143b1948ba4fc19d0d250a182596f6
- Evidence: Execution Log 002；evidence/observations.json 与 gallery-pages.txt；当前宿主严格 tsc 和 git diff --check 通过。
- Result clarity: 用户要求为已接受的终端原型补充工具、MCP 和其他消息模拟，全部英文且不执行真实操作。
- Bounded impact: 仅静态消息和既有预览的呈现及恢复入口；固定顶部、配置和输入保持原路径。
- Low risk: 本地可撤销的示例展示；权限和附件明确仅为示例；不新增权限、网络、持久状态或服务操作。
- Sufficient verification: 逐页核对所有类型和主要状态，恢复入口及原有交互和尺寸边界观察通过，严格类型检查通过。
- Task fingerprint: 7be2c033fccc6ecf0a439e731a951dab07893b1e2bea98eee76cc8111bc6634c

## Verification

- Passed: 源文件与观察证据哈希一致；23 条样例及恢复入口已由实际 InteractiveMode 核对。未运行单元或项目测试，用户可见终端需 reload 后评审。
```

## 范围

```
扩充现有 `/guard-preview` 的模拟消息；保持全英文、固定顶部、独立消息滚动和输入，不连接模型、MCP 或真实 Guard。权限、附件、运行中和流式内容均为明确标记的展示样例。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在现有英文 Guard 终端原型中展示可区分的多类型模拟消息，覆盖对话、thinking、工具调用及结果、MCP 调用、运行中、错误、权限等待和系统事件，保留固定顶部与滚动输入，不执行真实调用。"
  }
]
```
