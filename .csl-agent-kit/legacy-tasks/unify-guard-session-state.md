---
legacy: true
task_id: unify-guard-session-state
proposal_id: guard-execution-system
reason: historical
source_sha256: 5f1d30f3aba95a63f67601dd911e1e0a7c4c2debe159668afd7b1fa76c294d2a
---

# 统一 Guard 会话与 TUI 的状态来源

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-12 11:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/unify-guard-session-state/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/unify-guard-session-state/original.md)

```
# 统一 Guard 会话与 TUI 的状态来源

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-12 11:33) |
| Artifacts | [Artifacts](../artifacts/unify-guard-session-state/) |
| Kind | Task |

## Scope

重写 Guard 的状态与执行流程，覆盖主会话管理、Pi TUI、Guard 查看端及 Rex 兼容入口。[单页架构](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html) 已收录到 Guard 执行系统 Topic。用户已要求开始实施。清理范围是被新流程取代、确认无调用方的 Guard 代码。

## Target
- [x] T1: 定位同一 Guard 在浮窗显示 monitoring、会话系统消息却显示 configuring 的原因，并修正该状态不一致。
- [x] T2: 一个共享状态机负责 Guard 会话的有效状态与转换。会话管理、TUI 状态栏、各面板和系统消息都使用同一来源。
- [x] T3: 首次配置、启动监督、运行中保存设置、暂停、恢复、停止、需处理和完成时，各入口一致反映当前状态。监督受阻时，各状态入口显示橙色 `need_attention`，浮窗注明原因和可用操作。用户打开浮窗可跟进 Guard 接收到的事件、处理阶段和结果。
- [x] T4: 新执行流接管 Guard 的命令、状态写入、发布与效果回传。兼容入口进入同一 Core，旧执行流不再并行写入或重新推断 Guard 状态。移除被接管且已确认无调用方的旧 Guard 代码。
- [x] T5: 在推进目标或计划批次时，主 Agent 正常结束或失败停下都会唤醒 Guard worker。worker 依据结果和证据判断完成、可继续的下一步或阻塞。单次目标达成后结束，未达成时继续派发获授权的工作。周期目标完成当前批次后休眠并安排延时唤醒，到期由 worker 决定下一项工作。进度和完成条件不使用回合计数或回合上限。

## Plan

1. 核对单页提案中的状态所有权、公开状态契约和保留的执行边界。
2. 实现新 Core、串行命令与事实处理，以及原子提交和版本化快照。验证操作受理、实际生效、重试和旧代次回传。
3. 让现有 worker、调度器和目标桥接入新执行流。使 worker 在主 Agent 停下时判断目标或批次进度，并在周期批次完成后安排持久化延时唤醒。一次性接管已有 Guard 的会话、配置、目标与投递账本。
4. 切换会话管理、各 TUI 消费入口、预览和 Rex，移除旧执行路径。Guard 的主终端摘要和浮窗按[面板原型](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html#panel)呈现同一快照。复验截图场景、单次目标、周期批次休眠和唤醒、主 Agent 失败、用户中止、断线重连、审批和未知投递恢复。

## Execution Log

### 001 — 复现状态分歧

守护进程启动监督后，基于已启用的运行状态和最新配置算出 `status` 及配置就绪状态，并通过事件发布给浮窗。会话管理经桥转发的启动回执只有 `activated`、`phase` 和 `nextWakeAt` 等字段。查看端格式化该回执时读取打开会话时缓存的配置，保存目标和启用监督的事件不会刷新这份缓存。用现有状态函数和这两组输入重现回执 `configuring`、发布事件 `monitoring`。本次观察基于当前源码与输入回放，尚未在截图对应的运行实例复验。

### 002 — 调整为先审阅重写方案

用户确认统一状态来源，要求替换旧的执行流程，并先用一份 HTML 审阅架构图和流程图。现有桥与守护进程分别处理状态写入和投影，查看端又用不完整的操作结果重算状态。现有目标桥拥有主会话、身份校验与跨 Guard 的投递账本，独立进程拥有模型与 Guard 聊天。重写方案拟将状态所有权收口到主会话进程，并保留上述执行边界供审阅。

### 003 — 完成单页提案检查

单页包含系统架构、状态转换、命令提交、监督派发四张图，并附截图路径的版本回放及切换验收。HTML 的离线和几何检查无发现，四张图经 Chromium 渲染目检，1440 像素宽度核对文字边界和重叠，390 像素宽度核对图表区域独立滚动和目录跳转。提案待审阅，Guard 实现未改动。

### 004 — 以目标和证据驱动监督

用户明确取消回合计数，由 Guard worker 判断目标是否达成或主 Agent 是否受阻。活跃目标或批次上的主 Agent 自然结束与失败都触发模型评估。单次目标继续推进直到达成。周期目标仅在当前批次核验完成后休眠，到计划时间再判断下一项工作。模型负责业务判断，Core 保存决定并执行派发和计时。保留用户主动中止和授权检查，周期等待期间避免无关事件提前开启批次。

已更新单页的架构、状态、流程和验收。HTML 离线检查及 SVG 几何检查通过。Chromium 核对桌面文字位置、新流程图和 390 像素宽度图表独立滚动。

### 005 — 补充 Guard 面板原型

同一审阅页增加主终端摘要与浮窗联动预览。浮窗顶部用 Goal、状态、当前活动和下一步解释正在发生的事，周期目标显示当前批次和唤醒时间。对话默认打开，活动记录和配置按需查看。预览覆盖主 Agent 工作、Guard 评估、计划等待、审批和完成五个场景。Chromium 验证切换后各处状态同步、批次仅在周期样例显示，以及 390 像素宽度下双栏改为单列。离线和几何检查通过。

### 006 — 显示事件处理过程与橙色受阻状态

浮窗在默认对话页展示当前事件的触发、评估进度、动作回执或阻塞原因。监督受阻样例取代原审批样例，并由同一状态契约在摘要、状态栏与浮窗呈现橙色 `need_attention`。Chromium 核对五种场景的事件记录和三处状态同步，验证受阻色及 390 像素窄屏。离线和几何检查通过。

### 007 — 建立维护 Topic 并启动重写

建立 `guard-execution-system` Topic，归纳状态权威、事件驱动、单次与周期目标、面板和投递边界。登记单页 HTML 为带摘要的规范资源，收录 Pi 预览的历史记录。实现任务已绑定并采用当前修订。定位到旧系统的三套状态读取及守护进程内的唤醒循环，实施按入口切换并删除替代后的无调用路径。

### 008 — 接通新执行流

主会话的 Guard Core 持久化带版本的状态、事件处理和唤醒时间。管理与查看端读取同一快照，设置和启动回执经主会话桥返回。正常结束及失败从 Pi 收尾事件进入同一入口，worker 根据公开证据评估，Core 校验并执行核验完成、派发、阻塞与延时唤醒。移除了查看端重新推断状态、旧 worker 自动调度、无进展次数限制及已无调用的独立职责配置工具。保留目标派发权限、未知投递处理和已保存的 Guard 配置。

[隔离观察](../artifacts/unify-guard-session-state/evidence/execution-observations.md) 记录实际 Pi 1.10.0 普通与全屏、真实 Guard 进程、Unix IPC、周期重启与投递回执。严格类型、语法、差异格式和技能质量通过。未切换用户运行实例。

## Task Summary

**Guard 执行流** [运行时](../../../bin/guards/) 接管状态快照、目标评估调度、定时唤醒和生命周期回执。旧的状态推断、计数和后台检查路径从接管入口移除。

**Pi Guard 面板** [Pi](../../../pi/) 从统一快照显示监督状态、事件阶段、周期批次和唤醒时间，统一橙色受阻状态。

**Guard 使用契约** [技能](../../../skills/meta/agent-guard/) 描述单次、周期目标及状态回执。[Guard 执行系统 Topic](../topics/guard-execution-system.md) 登记长期设计与架构 HTML。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 基于现有目标桥、验证后的投递账本和独立模型会话。删除已替代的状态推测及旧唤醒循环。 | worker 保留启动、暂停和关闭等执行反馈，Core 读取这些事实。 |
| 稳定性 | A | 真实 Pi 和 IPC 观察覆盖启动、失败、完成、定时换代、用户暂停与旧投递结算。 | 模型判断使用本机替身，实际 Rex 窗口和用户正在运行的进程未验证。 |
| 完整性 | A | 各入口共用提交的状态，单次和周期执行有可回放证据。 | 当前代码待独立审阅。生命周期及配置仍借用现有执行器 RPC，尚需核查所有旧客户端过渡边界。 |

## Topic

- Schema: task-topic/v1
- Reference: self:guard-execution-system
- Repository: local
- Revision: ea0a6bf6da4faaee66b15f02b8c2edc7b9c25bd16d16a48b746cf1dc3ff2c35b
- Applies: G1–G5，含状态、监督、计划、面板、投递与兼容入口
- Mode: implementation

## Result

- T1: 以 Pi 1.10.0 和真实查看端复验保存 Goal 后启动。管理回执和 worker 查看结果均从 owner 的同一 revision 显示 monitoring。
- T2: Guard Core 发布持久化版本化快照。管理、浮窗、状态栏、汇总和 Rex 查看端都读公共快照；观察覆盖实际主会话及共享客户端，未打开独立 Rex 窗口。
- T3: 隔离 Pi 普通和全屏模式均呈现事件阶段、橙色受阻及完成。真实查看端与桥接覆盖配置、启动、暂停、重启、停止、恢复及等待。
- T4: 替换了旧状态推断、worker 调度、计数限制和无调用配置入口。新的管理回执及旧客户端入口由静态追踪与隔离 IPC 核对，保留实际在用的身份和旧投递适配。
- T5: Pi 正常结束及失败各触发一次评估。单次目标完成和失败后的后续派发已复验；周期任务睡眠跨进程更替保留同一时刻，到期派发下一批，隔离中采用本机模型替身。
- Review gate: Required — 当前 Pi 会话无法派发访问工作区且实际只读的新上下文审阅者。
## Block

- Reason: 实现已通过本机隔离验收。当前 Pi 会话缺少具备新上下文、工作区读取能力及只读工具限制的独立审阅调度工具，状态机、并发命令与兼容边界尚未通过独立审阅。
- Unblock when: 独立只读审阅者能够读取当前代码快照和 Topic。审阅并处理发现后复验相同范围。

## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 主会话 Core 接管监督、状态提交、IPC 管理及投递，涉及并发、进程换代和旧数据兼容。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/unify-guard-session-state/evidence/b3f0049fb2da0a65458b6805885b716d31484569047e0c6f6cf0f046015212f3.json#b3f0049fb2da0a65458b6805885b716d31484569047e0c6f6cf0f046015212f3
- Evidence: execution-observations.md，Pi 1.10.0 两种模式与真实 IPC，严格类型和技能质量检查。
- Task fingerprint: 7eb70ea3608046f9a2320f8ab85e0fe060bcc2071cbb83c0904ec255459364ca
```

## 范围

```
重写 Guard 的状态与执行流程，覆盖主会话管理、Pi TUI、Guard 查看端及 Rex 兼容入口。[单页架构](../artifacts/unify-guard-session-state/specs/guard-execution-flow.html) 已收录到 Guard 执行系统 Topic。用户已要求开始实施。清理范围是被新流程取代、确认无调用方的 Guard 代码。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "定位同一 Guard 在浮窗显示 monitoring、会话系统消息却显示 configuring 的原因，并修正该状态不一致。"
  },
  {
    "id": "t2",
    "description": "一个共享状态机负责 Guard 会话的有效状态与转换。会话管理、TUI 状态栏、各面板和系统消息都使用同一来源。"
  },
  {
    "id": "t3",
    "description": "首次配置、启动监督、运行中保存设置、暂停、恢复、停止、需处理和完成时，各入口一致反映当前状态。监督受阻时，各状态入口显示橙色 `need_attention`，浮窗注明原因和可用操作。用户打开浮窗可跟进 Guard 接收到的事件、处理阶段和结果。"
  },
  {
    "id": "t4",
    "description": "新执行流接管 Guard 的命令、状态写入、发布与效果回传。兼容入口进入同一 Core，旧执行流不再并行写入或重新推断 Guard 状态。移除被接管且已确认无调用方的旧 Guard 代码。"
  },
  {
    "id": "t5",
    "description": "在推进目标或计划批次时，主 Agent 正常结束或失败停下都会唤醒 Guard worker。worker 依据结果和证据判断完成、可继续的下一步或阻塞。单次目标达成后结束，未达成时继续派发获授权的工作。周期目标完成当前批次后休眠并安排延时唤醒，到期由 worker 决定下一项工作。进度和完成条件不使用回合计数或回合上限。"
  }
]
```
