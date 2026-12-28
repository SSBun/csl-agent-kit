---
legacy: true
task_id: dispatch-guard-instructions-with-source-indicator
reason: historical
source_sha256: 3f576e8f3848cb2f94cc75fe4dbd3094671254fb882567321a01c0eca8e22981
---

# 让 Guard 直接下达任务指令并在主会话标出来源

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 22:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/dispatch-guard-instructions-with-source-indicator/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/dispatch-guard-instructions-with-source-indicator/original.md)

```
# 让 Guard 直接下达任务指令并在主会话标出来源

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 22:25) |
| Artifacts | [Artifacts](../artifacts/dispatch-guard-instructions-with-source-indicator/) |
| Kind | Task |

## Scope

实现经用户确认的指令正文和来源展示，处理定时与目标事件的派发边界。使用隔离 Pi 验证。截图中的生产 Guard 未重载、配置或恢复。

## Target
- [x] T1: 用户授予 Guard 一项监督任务后，Guard 可按约定自动向绑定的主 Agent 下达具体执行指令。主 Agent 收到的正文与用户直接输入相同，只含指令，无需为已授权步骤重复确认。
- [x] T2: Pi 主会话为来自 Guard 的消息显示 🛡 前缀。来源和投递编号由系统记录，普通消息键入同一字符不改变消息来源。
- [x] T3: 保留任务范围、用户设置的派发时机、真正的目标确认与停止、投递去重。只用于观察的事件不派发新指令。

## Decisions

指令采用 Pi 可持久化的自定义消息，模型入口将它投影为原文 `user` 消息。Pi 用原有用户消息组件呈现 `🛡` 前缀。投递身份保存在消息详情并与当前 Guard 的投递账本核对。保留旧文本标记用于读取已保存的旧投递。带定时器的 Guard 默认只在定时事件派发；可用 `dispatchHooks` 明确设置，旧的纯事件 Guard 仍可按启用的事件派发。自身及其他 Guard 指令触发的目标回合结束后不触发下一条，观察继续从结果和心跳读取进展。

## Execution Log

### 001 — 更新投递与触发边界

经用户确认后实现。Pi 接收自定义消息时核对 Guard、投递编号、指令正文、执行代次、任务和状态。模型收到指令正文，进展工具可从当前已接收的投递确定 ID。创建、配置与浮窗状态同步派发事件设置。补齐使用说明并检查技能包。

### 002 — 隔离运行观察

Pi 1.9.0 运行真实本地 Guard 进程，以周期计时器触发，模型夹具在主 Agent 调用写文件及进展工具。比对模型请求正文、会话详情、重建聊天的 `🛡` 前缀和账本结果。复验手动发送、纯事件触发一次、真实确认、暂停、重复投递和自然语言排队权限。TypeScript、Node 语法、空白差异和 Guard 技能质量检查通过。项目测试套件未运行。[隔离观察](../artifacts/dispatch-guard-instructions-with-source-indicator/evidence/observations.json)

## Task Summary

**Guard 运行时** [运行时](../../../bin/guards/) 将纯指令与投递身份分开传输，区分观察与派发事件，阻断由 Guard 派发结果引出的自动自循环。

**Pi 扩展** [界面](../../../pi/) 使用用户消息样式显示带来源图标的正文，记录并恢复投递身份，保留主会话的提示提交 Hook 和进展工具入口。

**Guard 使用说明** [技能](../../../skills/meta/agent-guard/) 与 Pi 指南说明委托指令、事件模式和设置字段。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用 Pi 的自定义消息与用户消息组件，复用账本和现有监督状态。 | 历史恢复兼容已有正文标记和新的详情字段。 |
| Stability | A | Pi 1.9.0 隔离运行覆盖定时与事件派发、实际工具、真实确认、已停止状态和去重。 | 对话由本地夹具驱动，生产 Guard 未重新加载，旧账本兼容路径靠源码核对。 |
| Completeness | S | 三项验收均有在实际 Pi 入口的观察。 | 现有会话采用原代码，等待用户在该会话升级。 |

## Block

- Reason: 当前 Pi 会话没有可调用的独立只读 Reviewer。实现、隔离执行及固定证据已核对。
- Unblock when: 独立只读 Reviewer 可检查当前快照，并在审查通过后执行最终核验。

## Result

- T1: 隔离 Pi 1.9.0 真实定时器触发，模型以 user 角色接收纯指令正文并调用写入和进展工具。手动 /send 正文逐字送达。见 evidence/observations.json。
- T2: 隔离 Pi 验证主会话的 🛡 前缀在重建聊天后仍显示，来源和投递编号存于详情，模型正文不含两者。用户输入同一个图标没有 Guard 身份。见 evidence/observations.json。
- T3: 实际确认和显式停止阻止新派发，重复请求返回原回执。默认定时模式和显式仅观察不由相应事件派发，事件模式在目标完成后仅派发一次。另复验自然语言确认和排队派发。见 evidence/observations.json 和 intent-observations.json。
- Review gate: Required — 需要独立核对消息入口和运行时保护。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 切换 Pi 派发消息入口并改变自动事件路由，涉及确认和停止的权限边界、投递持久化、旧记录恢复与去重。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/dispatch-guard-instructions-with-source-indicator/evidence/a899ad13849b26b3cfbb409068182090a9802b4222a2a42060f72c426e1c03c2.json#a899ad13849b26b3cfbb409068182090a9802b4222a2a42060f72c426e1c03c2
- Evidence: T1–T3 的隔离 Pi 观察及 TypeScript、Node、技能质量和差异检查。
- Task fingerprint: 3113e69baa34085458d23ed37618478c7517d4af9453306b21a264c6b693de2e
```

## 范围

```
实现经用户确认的指令正文和来源展示，处理定时与目标事件的派发边界。使用隔离 Pi 验证。截图中的生产 Guard 未重载、配置或恢复。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户授予 Guard 一项监督任务后，Guard 可按约定自动向绑定的主 Agent 下达具体执行指令。主 Agent 收到的正文与用户直接输入相同，只含指令，无需为已授权步骤重复确认。"
  },
  {
    "id": "t2",
    "description": "Pi 主会话为来自 Guard 的消息显示 🛡 前缀。来源和投递编号由系统记录，普通消息键入同一字符不改变消息来源。"
  },
  {
    "id": "t3",
    "description": "保留任务范围、用户设置的派发时机、真正的目标确认与停止、投递去重。只用于观察的事件不派发新指令。"
  }
]
```
