---
legacy: true
task_id: add-pi-guard-session-command
reason: historical
source_sha256: 62182d4dd0a675ed7f1d6e140f1707647ed8b3cf96c78294ab74bc494df322a9
---

# 新增 Pi 内 Guard 会话命令

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 14:47)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/add-pi-guard-session-command/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/add-pi-guard-session-command/original.md)

```
# 新增 Pi 内 Guard 会话命令

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 14:47) |
| Artifacts | [Artifacts](../artifacts/add-pi-guard-session-command/) |
| Kind | Task |

## Target
- [x] T1: 用户可通过 /guard chat 在当前 Pi 界面的独立浮动窗口打开真实 Guard 会话、读取历史并直接对话，不以 Rex 为前提。
- [x] T2: 关闭 Guard 对话后可回到原工作会话，复用同一个 Guard，保留主会话关联、监督生命周期及既有授权边界。
- [x] T3: 未部署时不自动创建或启动监督，保留现有 Guard 管理能力和 Rex 窗口入口。

## Scope

为当前 Pi 提供不依赖 Rex 的 Guard 查看与人工对话入口。保留原工作会话、既有 Guard 的执行者身份、职责、生命周期和授权边界，不切换成另一个业务 Agent。暂不改变既有 Rex 导航。此次不启动用户实际 Guard、不操作业务会话、不修改终端或 Rex 权限、不运行单元/项目测试，不提交或发布；保留并行与未提交工作。

## Plan

1. 核实 Pi 原生浮层、输入焦点及 Guard 查看连接；复用既有查看客户端的 IPC 与控制规则。
2. 增加 /guard chat 浮窗，显示独立历史与输入，关闭只断开查看并返回原会话；未部署时只显示状态说明。
3. 使用隔离数据与合成模型核验真实 SDK 的浮层、聊天、只读、退出、重连和生命周期；完成静态检查、自评及 fresh 只读复审。

## Execution Log

### 001 — 请求与现有入口边界

用户在询问 Rex 支持边界后，希望提供 Pi 命令打开 Guard Agent 会话。核实当前 csl-guard 注册了 guard 命令，但默认和 open 仍进入 navigation 的 Rex 开窗路径，故增加命令别名本身不能解除 Rex 依赖。现已建立并聚焦本任务，拟提供当前 Pi 内真实 Guard 对话并可返回原工作会话；等待完整目标核对，未修改产品源码。相关已完成任务为 add-guard-status-bar-entry，本轮为新的入口结果，未重开或改写其交付记录。

### 002 — 用户指定浮动聊天窗口

用户明确沿用 /guard chat，并指定当前会话内独立的浮动聊天窗口。该交互细化保持此前已展示的当前 Pi 内对话与关闭返回目标，按用户本轮指令继续实现。浮窗只呈现 Guard 自己的会话，不把其消息写入主 Agent 的对话上下文；不新建第二个 Guard。Pi 1.8 的 ctx.ui.custom 原生支持 overlay，输入需转发焦点；Guard 查看器已有带身份验证的连接、独占写入、历史缺口、生命周期及不重放未知输入规则，优先复用。DDD 方法适用；TypeScript CLI SOP 排除了复杂 TUI，不套用其新增 CLI 库或测试要求。现有检查脚本会连带运行测试，故仅用明确的静态命令和限定的隔离观察。已具备真实 SDK 与 fresh 只读审查能力，不新建 worktree，不操作实际 Guard。

### 003 — 浮层实现与初轮验证

已新增原生 Pi 聊天浮层并接入 /guard chat；入口对未部署目标只显示说明，已有实例使用同一查看客户端连接，回退与关闭不调用 Rex。既有客户端增加无终端输入、呈现回调和取消信号，复用原写入身份、串行输入、控制与未知结果处理。初轮 SDK 观察确认 idle 不创建 Guard/模型、主会话草稿保留；核验发现连接刚获写权限但 UI 尚未拿到提交句柄的短暂窗口，已将输入就绪状态延后到句柄完成。首个 20 秒类型检查超时，随后更长的限定检查通过。探针也修正了 hooks=[] 应处于 watching 的前提，以及 regular 模式使用 previousLines 而非 fullscreen 缓存字段的观察方式；失败轮次不作为完成证据。当前仍在完成完整回归，未操作用户实际 Guard。

### 004 — 完整集成与静态核验通过

当前四文件版本通过真实 Pi 1.8 InteractiveMode、Guard daemon、IPC 与本机合成模型的完整一轮观察：fullscreen/regular 打开、鼠标关闭、流式回复、上下文与草稿隔离、缩放翻页、关闭后继续回复、历史重开、只读拒绝、取消初始连接及默认 CLI 回归均通过，Rex 调用为零。模型调用三次，仅针对合成 Guard；临时资源已清理。已确认原生 custom 被计入等待用户，故浮窗内恢复/重启仍受 TARGET_HELD 拒绝；关闭后主会话显式重启并保留持久历史已通过，提示和指南说明该边界。异步确认期间的重复回车、下一条草稿与失败输入恢复也已核验；修正了内置 Editor 自动清空的处理与提交键位 ID。最终语法、严格类型、四文件空白、Markdown 链接及打包预览通过，未运行测试套件。准备冻结本任务差异并进行独立只读复审。

## Task Summary

**Pi 浮窗与指南**（[pi/](../../../pi/)）：新增 /guard chat 命令及独立聊天浮层，复用原生输入、滚动与焦点，提供历史、流式输出、关闭返回、取消与输入草稿保护，说明不依赖 Rex 和等待状态下的控制边界；原 Rex 入口保留。

**Guard 查看客户端**（[bin/guards/](../../../bin/guards/)）：允许同一查看连接接入无终端输入与呈现回调，增加取消信号、公开历史重建和可观察提交结果；默认 readline/CLI 路径及既有身份、独占写入和生命周期校验保留。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 使用原生 overlay/Editor/Markdown/ScrollView 与已有 client.main，不另建 Agent、终端或传输协议，无新增依赖；差异限四文件。 | 当前按 Pi 1.8 的公开浮层及键位接口实现，未来 SDK 变化需重新核验。 |
| 稳定性 | A | 真实 SDK/IPC 验证正常聊天、退出/初始取消、只读、未确认草稿、停止等待边界和默认 CLI 回归；严格类型、语法、文档及包资源检查通过。 | 未使用真实终端应用、物理键盘或 IME；模型仅为本机确定性服务，不能推及所有提供商。 |
| 完整性 | A | 三个目标的命令入口、独立历史/输入、关闭返回、不依赖 Rex、idle 与兼容边界均有对应观察，详见 evidence/self-check.md。 | 当前主 Pi 需 /reload；停止的 Guard 先显示状态与控制，恢复后再连接历史。未运行单元/项目测试。 |

## Result

- T1: 当前四文件版本的真实 Pi 1.8.0 InteractiveMode 与 Guard IPC 验证 /guard chat 原生浮窗、历史、流式回复、焦点与缩放，Rex execFile 拦截计数零；见 evidence/floating-smoke-result.json、chat-screen.txt、self-check.md。终端为内存实现，未冒充物理终端。
- T2: SDK 隔离观察确认主会话消息和草稿不变、同一 Guard/sessionFile、关闭后回复继续、初始取消与独占写入拒绝、请求中不重放草稿；浮窗保留 waiting_user 和 TARGET_HELD，关闭后主会话重启同一 Guard。详见 evidence/self-check.md 与 floating-smoke-result.json。
- T3: 无 Guard 的浮窗零目标桥/Guard/模型；默认 Node CLI 输入/回复/detach 回归通过。原 Rex 路由与部署 handoff 调用静态保留，strict 类型/语法/文档/打包资源通过；见 evidence/static-result.json。未跑单元/项目测试或真实业务模型。
- Review gate: Passed — Fresh 独立只读审查 50ed594f-ffb4-45ed-b870-8f06921e7c22 未发现确认缺陷或 Target 阻断证据缺口。托管 round-01 与实际返回原文一致，16 文件快照/报告摘要已核实；无审查后漂移。保留多 Guard 仅静态、初始关闭不覆盖全部竞态及物理终端等非阻断限制。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 原生浮层输入/焦点/退出与共享查看客户端的取消、独占写入和生命周期协作发生行为变更，需独立审查上下文及授权边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/add-pi-guard-session-command/evidence/48672ee56e39c51b7ae2812950cff8129af014223f30c6f813aedf2fe2e1b448.json#48672ee56e39c51b7ae2812950cff8129af014223f30c6f813aedf2fe2e1b448
- Evidence: evidence/self-check.md 逐项核对三目标，真实 SDK/IPC 的限定观察、默认 CLI 回归及静态资源检查通过；物理终端/IME/提供商限制已记录。
- Task fingerprint: 1aed8246f54bcbe925b1d5376cc7136685daafadc70dcf36742f929b4abb2793

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/add-pi-guard-session-command/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/add-pi-guard-session-command/evidence/48672ee56e39c51b7ae2812950cff8129af014223f30c6f813aedf2fe2e1b448.json#48672ee56e39c51b7ae2812950cff8129af014223f30c6f813aedf2fe2e1b448 | no blocking findings | 582eba8982920fea43631c8d0351c39e8171c9012117553db24089cbd27931d0 |

## Verification

- Passed: 最终核对 16 文件实际内容与 Git 身份，check-evidence verified；round-01 原文/摘要与实际独立审查一致。真实 Pi SDK/Guard IPC 限定集成与 strict 类型、语法、文档、包资源观察仍绑定当前产物，三维自评仍适用。未运行单元/项目测试、物理终端/IME或真实提供商；未操作用户实际 Guard，当前主 Pi 需 reload。初始关闭探针不证明所有连接竞态。
```

## 范围

```
为当前 Pi 提供不依赖 Rex 的 Guard 查看与人工对话入口。保留原工作会话、既有 Guard 的执行者身份、职责、生命周期和授权边界，不切换成另一个业务 Agent。暂不改变既有 Rex 导航。此次不启动用户实际 Guard、不操作业务会话、不修改终端或 Rex 权限、不运行单元/项目测试，不提交或发布；保留并行与未提交工作。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可通过 /guard chat 在当前 Pi 界面的独立浮动窗口打开真实 Guard 会话、读取历史并直接对话，不以 Rex 为前提。"
  },
  {
    "id": "t2",
    "description": "关闭 Guard 对话后可回到原工作会话，复用同一个 Guard，保留主会话关联、监督生命周期及既有授权边界。"
  },
  {
    "id": "t3",
    "description": "未部署时不自动创建或启动监督，保留现有 Guard 管理能力和 Rex 窗口入口。"
  }
]
```
