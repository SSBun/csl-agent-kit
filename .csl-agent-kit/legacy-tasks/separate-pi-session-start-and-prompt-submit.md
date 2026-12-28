---
legacy: true
task_id: separate-pi-session-start-and-prompt-submit
reason: historical
source_sha256: 28a23f2de03c603f1b8abc99f586b4ef63dd27808e31cb4fad10e5c71ef2c9c2
---

# 拆分 Pi 的会话启动与消息提交 Hook

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-12 12:29)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/separate-pi-session-start-and-prompt-submit/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/separate-pi-session-start-and-prompt-submit/original.md)

```
# 拆分 Pi 的会话启动与消息提交 Hook

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-12 12:29) |
| Artifacts | [Artifacts](../artifacts/separate-pi-session-start-and-prompt-submit/) |
| Kind | Task |

## Target
- [x] T1: 新会话只触发一次 session-start，普通后续消息不重新运行启动规则。
- [x] T2: 静态契约在后续轮次持续生效，内容相同时复用已有提示词区段。
- [x] T3: 每条提交给 Agent 的新用户消息各触发一次 prompt-submit，消息处理与会话启动分开。

## Plan

1. 将会话启动规则接到 Pi 原生事件，并复用 Pi 的结构化提示词区段。
2. 核对普通与排队消息的分发、会话重载和确认模式更新。

## Execution Log

### 001 — 对齐原生时机并保留动态模式

用户确认拆分目标。Pi 1.10.0 的 `session_start` 在会话启动、切换或重载时触发。在普通新运行中，`before_agent_start` 能取得已展开的提示词；运行中排队的消息在 `message_start` 交付。两条入口只分发各自的新提交，原生启动事件独立保存会话规则。契约、SOP 列表、确认模式和提交内容使用独立区段。确认模式仍按实际会话和工作区每次新运行解析。`/title` 仍可刷新标题，只调用它自己的规则。

### 002 — 静态检查

更新宿主事件资料、指南和既有回归用例。TypeScript 定向类型检查、脚本语法检查和两仓差异检查通过。`agent-hooks` Skill Quality 无失败，初始上下文估算增至 1954 token，仍有原有同类警告。本轮未运行单元测试。

### 003 — 离线 Pi 会话观测

用仓库依赖的 Pi 1.4.0 和本机 Pi 1.10.0 的 SDK 分别运行内存会话，以本地模拟模型流捕获实际准备发送的上下文，全程禁用网络。先提交普通消息，在首轮运行中排队一条，再发送新轮次的消息并重载。两版均观测到 `session-start` 在启动和重载分别分发一次，四条提交各分发一次。1.10.0 的四个请求均只有一份契约区段，排队消息追加的指引只在相应请求出现。确认模式序列为 `confirm, confirm, solo, solo`。三宿主共同分发器另确认默认输出仍附带模式，仅 Pi 适配器明确请求分离时省略。未测真实供应商计费或缓存命中。

## Task Summary

**Pi 生命周期适配** [Pi 扩展](../../../pi/extensions/) 让启动规则在原生会话事件执行，用稳定区段保存结果，按普通和排队消息的交付分发 `prompt-submit`。

**工作契约 Hook 和说明** [Agent Hooks](../../../skills/meta/agent-hooks/) 支持 Pi 适配器分开应用静态契约和动态模式，事件资料与新入口一致。[项目指南](../../../docs/) 说明会话加载及重载行为。

**回归用例** [tests](../../../tests/) 覆盖启动规则次数、排队消息、重载和运行时模式更新。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | A | 沿用 Pi 的事件与结构化区段；模式仍调用共享解析器。 | 排队消息需在交付事件分发，并在请求上下文中追加其动态指引。 |
| 稳定性 | A | 两版真实 Pi SDK 的离线会话通过，覆盖同会话重载和模式变更。 | 未运行单元测试和真实供应商请求；第三方强制替换系统提示的扩展可覆盖排队提示区段。 |
| 完整性 | A | 启动与消息提交次数、每个请求中的契约区段以及模式序列均有可观测结果。 | 生命周期与确认偏好路由改动仍需独立审查。 |

## Block

- Reason: 当前会话没有可派发新鲜只读 Reviewer 的工具，生命周期改动的必需独立审查尚未执行。
- Unblock when: 提供实际新鲜上下文和只读工具限制的 Reviewer 派发入口，能读取本任务和已固定的八份源码及相关资料。

## Result

- T1: Pi 1.10.0 和 1.4.0 离线会话都在 startup 和 reload 分别分发一次；中间三条消息不触发 session-start。见执行日志 003。
- T2: Pi 1.10.0 的四个请求均只有一份静态契约，模式按 confirm、confirm、solo、solo 更新。未测供应商缓存与计费。
- T3: 四条离线消息包含一条运行中排队消息，每条只出现一条 prompt-submit 记录，排队指引到达相应请求。
- Review gate: Required — 生命周期与工作契约路由改动需新鲜只读独立审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: Pi 会话事件路由、提示词区段和确认模式的生效时点交互，关系到启动规则和任务确认约束是否到达模型。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/separate-pi-session-start-and-prompt-submit/evidence/7118bcb2ae7b7cf13d5caf84d456a768294987759c01dc0cbfd25eb65b44bce2.json#7118bcb2ae7b7cf13d5caf84d456a768294987759c01dc0cbfd25eb65b44bce2
- Evidence: 执行日志 002–003，两个版本 Pi 的离线会话与三宿主注入输出检查。
- Task fingerprint: 9015dce05a5d1a3569fcdc6079172df19cc6189fc0b1351203d9188b98e3cb20
```

## 目标

```
[
  {
    "id": "t1",
    "description": "新会话只触发一次 session-start，普通后续消息不重新运行启动规则。"
  },
  {
    "id": "t2",
    "description": "静态契约在后续轮次持续生效，内容相同时复用已有提示词区段。"
  },
  {
    "id": "t3",
    "description": "每条提交给 Agent 的新用户消息各触发一次 prompt-submit，消息处理与会话启动分开。"
  }
]
```
