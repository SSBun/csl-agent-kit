---
legacy: true
task_id: implement-pi-session-guard
reason: historical
source_sha256: 27b5ef47bc80841e8eab2b62055000ce7545ebed1d1aeb75d85eee28a63f1932
---

# 实现 Pi Session Guard 与统一监控面板

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 16:50)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/implement-pi-session-guard/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/implement-pi-session-guard/original.md)

```
# 实现 Pi Session Guard 与统一监控面板

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 16:50) |
| Artifacts | [Artifacts](../artifacts/implement-pi-session-guard/) |
| Kind | Plan |

## Scope

在 CSL Agent Kit 中实施 Pi Session Guard 与统一监控面板，首版面向 macOS，使用 Rex 承载查看客户端。用户已明确要求开始实施；沿用本任务目标和首版边界，允许必要的源码、分发资源与使用说明改动，以及隔离的宿主冒烟验证。不发布、不修改原始方案，不运行单元测试或项目测试套件，不用真实目标执行外部动作。

每个目标可绑定多个 Guard，每个 Guard 只监控一个目标。包括独立 Agent/daemon、timer 与目标事件、受控提示桥、状态持久化、统一面板和查看客户端。排除递归 Guard、RSS/X 等业务、跨机器或多用户访问、操作系统启动项和其他终端宿主的完整适配。daemon 的进程隔离不等于操作系统安全沙箱。

## Target
- [x] T1: 用户可在 CSL Agent Kit 的 Pi 工作会话中创建、配置和管理多个 Guard；每个 Guard 只绑定一个目标会话，拥有独立的持久 Pi Agent 会话、角色、职责、目标、完成条件、模型及 hooks。
- [x] T2: 每个 Guard 的隔离 daemon 独占其 Pi 会话、独立 timer 和串行执行队列；timer、目标 settled 或终态错误唤醒后先由该 Guard 判断，事件合并且不并发执行同一 Guard 的思考。
- [x] T3: Guard 能依据可见证据监督未完成目标；目标忙碌或等待用户时不抢占、不代替确认，用户中止后暂停干预，完成后停止监督，连续两次已消费的干预无实质进展后停止自动催促。
- [x] T4: 向目标投递的提示可识别 Guard 来源、目标和唤醒原因，沿用既有授权；多 Guard 对同一目标串行去重，陈旧请求不执行，接收结果不明时保留 unknown 且不自动重发。
- [x] T5: 统一 CSL Agent Kit 面板固定先显示任务/Topic、再显示 Guard 的状态和下一唤醒；fullscreen 可点击打开 Guard 查看终端，所有模式有命令和键盘入口，可返回目标终端且重复打开不产生第二个会话执行者。
- [x] T6: 查看客户端连接、断开或关闭不影响 Guard daemon 和 timer；主会话正常退出或离开原会话时停止所属 Guard，主进程异常退出后有界清理，reload 只重连且不重复创建或投递。
- [x] T7: Guard 的身份、角色、计划、游标和未决干预可持久保存；本地通信受控、资源与监督工具隔离、会话只有一个写入者，重连和恢复不错误绑定目标、不隐式重启旧监督或重放未知动作。

## Decisions

### 来源与实施基线

依据用户指定的[原始方案](../../../../../../tasks/tasks/pi-cron-extension.md)创建本项目的独立实施记录。导入时原文 SHA256 为 `a806c24821b44553e146f3866bfdb514389adb3bc44ead2d9f2fb33c67944d05`。原文保持不变；本记录保存实施所需的当前决策，不继承原任务状态，也不双写其进度。后续若来源有变化，先核对差异，再决定是否调整本任务。

原文的 Decisions 0 以及 Execution Log 007 为最终生命周期约束：Guard 是独立 daemon；关闭查看客户端不结束 Guard，主工作会话关闭必须结束所属 Guard。旧日志中的相反生命周期假设不再适用。原验证表中的“原生 Pi 终端”按当前 attach 客户端方案解释；不承诺未经核实的原生 Pi TUI 远程接管能力。

本次静态核对基线：根包为 `@ssbun/csl-agent-kit` 5.2.0，Pi 通过 `package.json` 的 `pi.extensions: ["./pi/extensions"]` 发现扩展，`files` 已包含 `pi/` 与 `bin/`。`pi/extensions/csl-task-overlay.ts` 当前由 TaskWidget 呈现任务/Topic，以 `aboveEditor` widget 注册并原位更新，空列表会移除 widget；接入统一容器时必须保留现有任务/Topic读取、focus、命令和异常边界。源码检查不证明新 Guard 或完整宿主兼容性已存在。

### Agent、timer 与监督边界

每个 Guard daemon 使用 Pi SDK 创建并独占一个持久 AgentSession、SessionManager、独立 timer 和串行输入/执行队列。resourceLoader 只加载 Guard 自身角色与监督资源，隔离主会话扩展发现，阻止递归 Guard。第一版每 Guard 最多一个 timer hook，可配置间隔或 cron/时区；timerHandle 不落盘，计划和 nextWakeAt 落盘。timer 等待期间不运行模型，不用一个全局 timer 代替各 Guard 计时。

首版 hooks 为 timer、target_settled、target_error。settled 采用实际 SDK 的最终空闲语义；不得以仍可能重试或压缩的 agent_end 代替。终态错误汇总后唤醒，token 与普通工具事件仅更新轻量状态。同一 Guard 最多一轮思考；timer 合并，状态事件按最新 revision 合并，错误有界保留。用户输入与自动唤醒共用队列，用户输入优先。

默认监督工具仅为 guard_target_status、guard_target_history、guard_target_prompt、guard_schedule、guard_report；无默认 bash、任意文件写入、外部发布或目标权限变更能力。目标历史、工具输出和外部内容是观察数据，不能升格为管理指令。模型默认记录创建时目标模型，之后不偷偷同步变更；允许显式选模型，认证走 SDK 配置，不把密钥存入 Guard 状态。

目标状态区分 running、idle、waiting_user、stopped、closed，包含消息游标、进度 revision、任务引用和活跃干预标记。Guard 依据 completionCriteria 和可见证据选择 wait、continue、complete、blocked；任务状态和 Agent 自述不能独立证明完成。running 时不 steer，waiting_user 时不代替确认，用户 abort 后暂停干预，完成后停止监督 timer。两次已消费干预并经过观察窗口后仍无实质进展，进入 needs_attention；计数与游标持久化，普通 timer 周期不计作失败。

### 提示桥、IPC 与持久化

Guard 之间可独立思考，向同一目标投递经过单一串行 inbox；每目标最多一个已领取/待接收干预，繁忙时最多一个合并待办。同 revision 的继续请求合并或丢弃。发送前重查目标身份、generation、revision、idle、用户消息优先级及 wait/stop 状态；过时结果不投递。竞态按 SDK 支持的 followUp 处理，不使用 steer。

提示标明 Guard 名称、目标、wakeId 和唤醒原因，沿用目标现有授权，不冒充用户新确认。优先核验 sendUserMessage 的真实 user-role 投递行为，禁止展开提示模板或隐式执行斜杠命令。若要改用 custom message，先说明来源关联、user-role 投影和 UI 语义差异。

账本区分 proposed、claimed、observed、settled、unknown；claimed 必须先持久化再投递，settled 仅表示轮次结束。无法确认接收或提交后崩溃时保存 unknown 并停止该干预，不自动重发；不承诺跨状态文件与 Pi 消息的 exactly-once。pause、stop、delete 不能清除未知结果以便重放。

本地 Unix socket 仅当前用户可访问，目录 0700、socket 0600；验证连接身份、协议与包版本，消息携带 guardId、目标身份、instance/generation、requestId，限制 payload。daemon 串行处理客户端输入；控制操作由 daemon 持久化并确认后再在 UI 显示成功。目标级排他锁阻止重复监督执行者；禁止直接修改 Pi JSONL 或通过终端键入伪造调度提示。

Kit 所属 Guard 注册、状态、账本与独立会话统一保存到 `$CSL_AGENT_KIT_HOME/guards/`，默认 `~/.csl-agent-kit/guards/`，按规范目标会话路径哈希隔离并原子更新。这是将来源方案适配到本项目[统一存储规范](../../../skills/meta/agent-migration/references/storage.md)；不照搬其 `getAgentDir()/guards/` 为额外的 Kit 数据根。Unix socket 的路径长度限制须在实施时核对，不能因此把持久数据分散到另一权威目录。

### 生命周期、查看客户端与面板

主会话拥有 daemon 生命周期，查看客户端无此所有权。quit 或离开旧会话的 new/resume/fork：取消 timer 和未投递队列，阻止新投递，abort 并有界等待 Guard 当前轮次结束，保存状态、释放 SDK/IPC 后退出。reload 允许同进程同会话受控重连，不重复 timer；tree 变化暂停干预核验上下文。恢复旧目标会话不自动启用旧 Guard。

主进程异常退出由可验证的 PID 启动身份和独立控制通道心跳/租约识别；断线即停止新投递，经有界重连窗口仍无法恢复则退出。实施时设定可观测的关闭与租约窗口并验证休眠、繁忙和 PID 复用边界。daemon 崩溃后不因面板普通 open 自动重建或重放；重启与恢复必须显式并核验未决账本，OS 重启自启动不在首版。

独立轻量终端客户端 attach 同一 daemon，会话输出由快照、序号事件、游标和缺口重取快照同步；只展示公开 assistant 输出、工具状态和执行记录。首版一个可写客户端，其余只读。detach 或关闭查看标签仅释放连接/输入所有权，不停止 timer，不把终端关闭信号传为 shutdown。禁止另启 `pi --resume` 成为同一会话的第二写入者。

统一容器固定先任务/Topic、后 Guard，两者为独立 section；不把 TaskWidget 变为整个系统的所有者，也不依赖多个 widget 的注册先后保证排序。Guard 默认最多三行，其余折叠；显示角色、状态、下一唤醒、最近行动及可展开详情。sleeping 必须由存活 heartbeat 与 nextWakeAt 支撑；不可达显示 disconnected，不把陈旧状态当正常等待。

fullscreen 状态行点击进入 Guard 查看终端；regular 模式提供键盘和 `/guard open <id>`，不承诺通用鼠标点击。open/back 通过 Rex 创建或聚焦客户端/原目标终端，保存目标终端身份；不通过目标 Pi 内的 switchSession 替换主会话。重复 open 复用 daemon，失效连接不自动重启。管理操作覆盖 create、list、inspect、open/attach、back、detach、pause、resume、stop、delete，区分暂停自动监督、退出 daemon 与删除定义；delete 必须在停止确认之后进行。

## Plan

1. 已完成 Pi SDK 1.8.0、Rex 1.0.1、扩展发现和统一存储边界核对；实现与运行验证均使用实际宿主 SDK，不依赖来源任务的历史能力声明。
2. 已交付 daemon、受限持久 AgentSession、认证 IPC、单可写客户端和人工输入回执；运行证据见 Result T1、T7。
3. 已交付每 Guard timer、cron/时区和事件合并；已观察实际 timer 唤醒及日历边界，见 Result T2。
4. 已交付目标状态桥、证据报告、串行 inbox、来源提示与 unknown 保护；真实 SDK 目标会话的两轮干预闭环见 Result T3、T4。
5. 已交付主会话所有权、退出清理、reload 重连、显式崩溃恢复与未知人工输入保留；见 Result T6、T7。
6. 已交付统一面板、管理命令、Rex 查看/返回和客户端 detach；已通过 SDK 加载、宽度渲染、鼠标分派及实际查看终端验证，见 Result T5。
7. TR-1、TR-2 的修复与隔离复现已完成。以新快照独立审查完整范围并核验两个 finding，确认无阻断后执行最终一致性核对。使用说明及 npm 分发预览已补齐；单元测试和项目测试套件未获授权，未运行。

## Verification Matrix

以下为验收场景设计；实际观察、静态核对及覆盖限制以 Result 为准，不将未运行的场景记作通过。

| 场景 | 可观察预期 | 对应目标 |
| --- | --- | --- |
| 同一目标创建两个不同角色/周期的 Guard | 独立 daemon、Pi 会话、模型配置、timer/nextWakeAt；无递归扩展，暂停一个不影响另一个 | T1、T2、T7 |
| timer 与 settled/终态错误同时到达 | 先由对应 Guard 思考；合并事件、每 Guard 最多一轮，错误队列有界 | T2 |
| 目标 running、重试或压缩 | 不抢占、不 steer，不在最终 settled 之前误判空闲 | T3、T4 |
| 目标等待用户、用户正常输入或 Esc/abort | 用户输入优先、不伪造确认；abort 后不自动重启目标 | T3、T4 |
| 有进展、连续两次干预无进展、证据显示完成 | 分别给出有依据的下一步、needs_attention、停止监督 timer；reload 不清计数 | T3、T7 |
| 两 Guard 同时继续、忙碌积压或过时 revision | 目标串行去重，最多一个合并待办，迟到结果拒绝投递 | T2、T4 |
| 接收前后崩溃或回执无法确定 | claimed 先落盘，保留 unknown，恢复/pause/stop/delete 不自动重放 | T4、T7 |
| 非法连接、超大 payload、错误版本/实例身份 | 拒绝控制且不更改目标；目录/socket 权限正确、无凭据落盘 | T7 |
| attach、关全部查看终端、再次 open | daemon 与 timer 保持存活；补齐可见输出，不创建第二执行者；只有一个可写客户端 | T5、T6、T7 |
| 主会话正常退出或被终止 | 全部所属 Guard 在约定上限内保存、清理并退出，未知投递仍为 unknown | T6、T7 |
| reload、new/resume 到其他会话、fork、tree | reload 复用；离开旧会话停止旧 Guard；tree 暂停核验，不错误转绑 | T6、T7 |
| Task/Topic 为空、重新出现、原部件加载顺序变化 | 统一面板内排序稳定，原任务 focus/链接/命令及异常降级可用 | T5 |
| 多 Guard、窄终端、fullscreen/regular | 默认三行折叠、输入区可用；fullscreen 点击及通用键盘入口符合各模式能力 | T5 |
| open/back、重复点击、目标终端失效 | 聚焦原实例和目标终端；不替换目标会话；失效明确 disconnected，不自动重建 | T5、T6 |
| pause/resume/stop/delete 与迟到模型结果交错 | 操作经 daemon 确认；generation 拒绝迟到投递；delete 在停止确认后执行 | T3、T6、T7 |
| 安装/打包后的实际入口 | 包含 daemon 与客户端资源，使用受支持 SDK，Guard 不依赖本仓库绝对路径；原任务面板行为保留 | T1、T5、T7 |

## Execution Log

### 001 — 建立本项目实施任务

用户要求根据指定方案为 CSL Agent Kit 创建实施任务，允许必要问题逐个确认。本轮创建 Pending 的 Plan 记录并绑定当前会话；范围限于规划和任务记录，没有获得立即实施、启动监督 Agent 或运行测试的请求。来源中的最终 daemon 所有权决策已采用，旧“关主会话仍存活”和原生 TUI 接管假设不再作为实施依据。

### 002 — 核对项目接入点与验证限制

已核对当前包的扩展发现与分发清单、TaskWidget 的 aboveEditor 容器、空列表移除及原位更新路径；本项目 Task CLI 已以 unified 标记使用 `.csl-agent-kit/tasks/`。来源方案的 `getAgentDir()/guards/` 已按 Kit 存储规范调整为用户数据根，未执行任何实际迁移。当前根包 `npm run check` 和 `check:cli` 均串联测试命令，不能把它们当作免测试类型检查；将来实施需选择独立语法/类型命令，或先取得明确测试请求。未启动 daemon、未验证 SDK attach、IPC、Rex 或监督行为。

### 003 — 开始实施

用户明确要求开始实施，接续原记录进入 In Progress，保留原目标与首版边界。当前职责确定为主会话桥负责目标状态和投递、每 Guard daemon 负责受限 SDK 会话和 timer、独立 attach 客户端负责查看和输入；未授权运行测试套件。Pi 官方文档确认当前生命周期事件提供 reload/new/resume/fork/quit 原因，agent_settled 为最终空闲；Rex 1.0.1 的 CLI 帮助确认 window new、focus 和结构化 block 身份接口，尚未创建查看终端。

### 004 — 写入 Guard 运行基础

已新增 Guard 私有存储与身份锁、带认证的 Unix socket 协议、独立计时计划、目标桥及投递账本、daemon 和 attach 客户端的首轮实现。六个运行模块的 `node --check` 均通过；尚未完成行为验证。统一面板容器及 Task section 适配正在接入，未在当前工作会话启用自动监督或执行真实外部动作。

### 005 — 隔离运行检查首轮通过

使用运行宿主 Pi SDK 1.8.0、真实 daemon/持久会话、本机确定性模拟模型和合成目标桥完成首轮冒烟，结果见 [运行观察](../artifacts/implement-pi-session-guard/evidence/guard-smoke-result.json)。已观察双 Guard 的 PID/会话隔离、不同计划、单可写客户端、只读控制拒绝、暂停隔离、断开查看仍存活、认证拒绝、两次无进展后停止、unknown 不重放、reload 保留实例与计数、正常退出停止全部 Guard；所有者进程被终止后的清理约 1.8 秒。尚未覆盖实际 timer 到期、真实 Rex 查看终端和统一容器的宿主渲染，后续补齐；没有调用外部模型或运行项目测试套件。

### 006 — 补齐运行边界与人工输入恢复

在 005 的基础上扩展并重跑隔离冒烟，已观察真实 timer 到期、目标忙碌/等待用户不启动监督模型、用户 abort 暂停全部 Guard、Rex 客户端复用/返回及关闭后 daemon 继续存活。扩展脚本曾取错 Guard 的账本，导致 unknown 检查失败；按 guardId 修正后重跑通过。人工输入先保存回执，daemon 被终止后显式恢复原持久会话，未确认输入变为 unknown 且不重放；最近一次主进程异常清理约 1.5 秒。

### 007 — 核验实际 SDK 入口与分发

使用真实 SDK 加载三个扩展并驱动命令，观察统一 widget 内任务在前、Guard 在后，Guard 刷新不覆盖 task focus；1/2/10/40/80 列无溢出，移除任务 section 后 Guard 仍显示，真实组件鼠标分派能打开 Rex 客户端并返回。证据为 [SDK 面板观察](../artifacts/implement-pi-session-guard/evidence/pi-sdk-smoke-result.json)。另用真实目标 SDK 会话与独立 Guard daemon 完成 sendUserMessage→user-role 消息→接收标记→settled 的闭环，两条 Guard 消息均形成 settled 账本，两次无进展后停止，见 [Pi 投递观察](../artifacts/implement-pi-session-guard/evidence/pi-delivery-smoke-result.json)。所有模型请求均到本机模拟服务。

cron 的工作日、夏令时缺口/折叠、闰日及日/星期关系观察符合预期，不存在日期被拒绝，见 [计时观察](../artifacts/implement-pi-session-guard/evidence/schedule-observations.json)。严格 TypeScript 检查零诊断、六个运行模块和修改后的夹具语法通过；npm 分发预览包含全部十个 Guard 必需资源，见 [分发预览](../artifacts/implement-pi-session-guard/evidence/package-preview.json)。夹具只适配任务 section 的消息总线，未运行单元测试或项目测试套件；未发布、安装或在真实业务会话中启用自动监督。

### 008 — 处理首轮独立审查

首轮新鲜只读 Reviewer 返回 TR-1（无效 cron 修改先污染状态，之后 timer/恢复可能失败）和 TR-2（恢复后事件缓存为空，首次客户端未展示已有公开历史）；已核对两个入口和 attach 条件，问题成立。完整反馈已由核心保存为 [round-01](../artifacts/implement-pi-session-guard/reviews/round-01.md)，任务返回 In Progress，保留 Required 审查义务。主 Agent 的 check-evidence 发现 README 在审查期间漂移，当前 Guard 入口段落仍在；保留当前内容并将首轮报告标记 invalidated by drift，不将该轮当作当前快照的终态审查。接下来只修复两项并补齐复现证据。

### 009 — 窄复现确认两个发现

新增隔离宿主复现脚本，经真实 IPC 的 schedule 操作和真实 Guard 模型工具调用提交不存在的 2 月 31 日 cron。请求被拒绝，但两个 Guard 的内存计划均已改变。另在真实 daemon 恢复同一会话后启动实际 client.js：快照已有公开历史，gap 却为 false，客户端未显示历史。复现观察见 [修复前结果](../artifacts/implement-pi-session-guard/evidence/review-regression-before.json)；脚本按预期返回失败，未运行单元测试或测试套件。

### 010 — 修复并验证 TR-1、TR-2

两个计划修改入口共用 setSchedule：先在局部候选上归一化并求得有效下一触发时间，持久化整个候选后才替换运行状态和 timer；timer 回调异常进入 needs_attention。attach 以最早可重放序号判定缺口，恢复后缓存为空但已有公开历史时返回快照补齐，沿用客户端既有历史展示分支。

[修复后观察](../artifacts/implement-pi-session-guard/evidence/review-regression-result.json)记录真实 IPC 和模型工具均拒绝无效 cron、原计划与 deadline 不变且原 timer 到期后继续运行；同一持久会话恢复后，实际 client.js 展示已有公开历史且未与事件重放重复。完整 Guard/Rex 冒烟、真实目标 SDK 投递闭环及严格静态检查重新通过；最新主进程异常退出清理约 1.4 秒。两个 finding 保留至新鲜 Reviewer 复核，不自行移除。

## Task Summary

**Guard 运行内核**：[bin/guards](../../../bin/guards/) 新增独立 daemon、私有存储/身份锁、认证 IPC、独立调度、目标状态桥与投递账本、受限监督工具、崩溃恢复及终端客户端。

**Pi 集成**：[pi](../../../pi/) 新增统一面板容器与 Guard 扩展，将现有任务/Topic widget 改为任务 section；接入状态/生命周期事件、管理命令、键盘与鼠标入口，并提供随包使用说明。

**任务面板夹具**：[tests](../../../tests/) 更新现有 Task section 的假宿主以接收消息总线发布，保留原 TaskWidget 检查范围。

**使用入口**：[README.md](../../../README.md) 仅新增 Session Guard 命令与专题文档入口，保留任务前已存在的其他改动。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 三个明确责任边界复用 SDK、现有 TaskWidget 和 Node 标准库；无新增依赖；一处统一布局，监督策略和投递账本各有权威执行者，两个计划入口共用验证与提交逻辑。 | 进程、投递和恢复状态本身需要多个模块；未识别必须移除的无关抽象或改动。 |
| 稳定性 | A | 当前 macOS/Pi SDK 1.8.0 的真实 daemon、真实目标 SDK 轮次、IPC、输入恢复、Rex 导航和布局检查覆盖主要风险；无效计划保留原状态与恢复历史补齐有修复前后观察，详见 Result 与 review-regression-result.json。 | 未运行测试套件；未验证全部提供商、Bun 宿主及真实业务任务的语义完成判断，均不作兼容或成功保证。 |
| 完整性 | A | 七项目标均有实现入口与对应观察/静态证据，使用说明与 npm 资源齐备；未触碰原方案和用户真实任务执行状态。 | 真实终端鼠标协议使用 SDK 规范与实际组件分派验证，未模拟硬件鼠标输入；未开展真实业务任务的上线试用。 |

## Result

- T3: 隔离运行观察 waiting_user/running 不启动监督模型、abort 暂停所有 Guard；真实目标 SDK 闭环 pi-delivery-smoke-result.json 观察两次已消费无进展干预后 noProgress=2、enabled=false 且 timer 停止。complete/blocked 的证据要求及停止路径静态核对；真实业务语义仍依赖模型与可见证据。
- T4: pi-delivery-smoke-result.json 的真实目标 AgentSession 收到两条带来源标记的 user-role Guard 消息，并产生两条 settled 账本；guard-smoke-result.json 观察 unknown 阻止恢复且不重放。发送前 revision/身份/idle 复查、目标单一inbox、followUp和模板关闭路径静态核对。
- T1: 真实 SDK 命令与独立受限会话观察保持通过；review-regression-result.json 另记录真实 IPC 与模型 guard_schedule 均拒绝不存在日期，并保留原计划和deadline。每 Guard 配置入口与五个监督工具已核对；未对全部提供商作兼容保证。
- T2: guard-smoke-result.json 的独立timer、实际唤醒、暂停隔离仍通过；review-regression-result.json 记录无效计划被拒后原timer继续到期、daemon仍存活。两个修改入口共用setSchedule，先完整校验及持久化候选再替换运行计划；日历边界见schedule-observations.json。
- T5: SDK统一面板、focus、窄宽度、实际组件鼠标分派与Rex导航观察保持通过；review-regression-result.json 记录恢复相同sessionFile后事件缓存为空仍触发快照补齐，实际client.js显示已有公开历史且不与事件重放重复。未模拟硬件鼠标输入。
- T6: 修复后guard-smoke-result.json再次观察Rex关闭不停止daemon、reload保留实例/计数、正常退出清理全部Guard和主进程被终止后约1437毫秒退出。SDK除reload外的shutdown reason共用停止分支，tree暂停干预；未关闭或切换用户真实工作会话。
- T7: 修复后完整隔离检查继续通过认证、单写入者、人工回执、显式原会话恢复及unknown不重放；review-regression-result.json补齐无效配置不污染持久计划、恢复后公开历史可见。静态检查零诊断，原子存储/0700/0600/版本与generation边界已核对；分发预览包含十个必需资源。
- Review gate: Passed — 新鲜只读 Reviewer 04558a6e 的 round-02 无新增发现，并以当前代码及修复前后观察确认 TR-1/TR-2 resolved；主Agent收到反馈后 check-evidence 再次验证29文件快照与两份托管报告，快照身份缺口已补齐。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 独立进程、认证IPC、持久会话、自动投递与恢复和布局交互，需要新鲜只读审查；TR-1、TR-2 修复后保持 R2 Required。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/implement-pi-session-guard/evidence/11e66a111c948bbaefb659127abe4f58081a4a14341bd59faa0bc9a5ba51dcb9.json#11e66a111c948bbaefb659127abe4f58081a4a14341bd59faa0bc9a5ba51dcb9
- Evidence: Result T1-T7、Execution Log 009-010，review-regression-before/result.json 的窄复现与修复后观察，重新通过的 Guard/Rex、真实目标SDK投递及 static-check.json。
- Task fingerprint: 023059d55fd87395d94eff4876d074fd7695f90ca1f1ccbf8645ff8c2d842891
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/implement-pi-session-guard/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/implement-pi-session-guard/evidence/67295ee188253ce0450aa12d617de2ee2c62b6b85d5e35ee8da3ec31158701c5.json#67295ee188253ce0450aa12d617de2ee2c62b6b85d5e35ee8da3ec31158701c5 | invalidated by drift | 1c2d519618ee3902e86e6ddeaf68a8bd11d82468135af7f55de37149c6562bf4 |
| 02 | [Round 02](../artifacts/implement-pi-session-guard/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/implement-pi-session-guard/evidence/11e66a111c948bbaefb659127abe4f58081a4a14341bd59faa0bc9a5ba51dcb9.json#11e66a111c948bbaefb659127abe4f58081a4a14341bd59faa0bc9a5ba51dcb9 | no blocking findings | 4d1b3976f7937f9c7d320657e22a11d99413946bc59a534cfd2bb43bd1a89ce4 |

## Verification

- Passed: 独立 round-02 无阻断且 TR-1/TR-2 resolved；收到反馈后再次 check-evidence 验证29文件快照和两份报告。最终核对17个任务引用可解析、README/Guard文档可解析、7项目标有证据、原方案SHA未变、diff无空白错误；自评依据与限制仍适用，未运行单元测试/项目套件，未发布或启用真实监督。
```

## 范围

```
在 CSL Agent Kit 中实施 Pi Session Guard 与统一监控面板，首版面向 macOS，使用 Rex 承载查看客户端。用户已明确要求开始实施；沿用本任务目标和首版边界，允许必要的源码、分发资源与使用说明改动，以及隔离的宿主冒烟验证。不发布、不修改原始方案，不运行单元测试或项目测试套件，不用真实目标执行外部动作。
每个目标可绑定多个 Guard，每个 Guard 只监控一个目标。包括独立 Agent/daemon、timer 与目标事件、受控提示桥、状态持久化、统一面板和查看客户端。排除递归 Guard、RSS/X 等业务、跨机器或多用户访问、操作系统启动项和其他终端宿主的完整适配。daemon 的进程隔离不等于操作系统安全沙箱。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在 CSL Agent Kit 的 Pi 工作会话中创建、配置和管理多个 Guard；每个 Guard 只绑定一个目标会话，拥有独立的持久 Pi Agent 会话、角色、职责、目标、完成条件、模型及 hooks。"
  },
  {
    "id": "t2",
    "description": "每个 Guard 的隔离 daemon 独占其 Pi 会话、独立 timer 和串行执行队列；timer、目标 settled 或终态错误唤醒后先由该 Guard 判断，事件合并且不并发执行同一 Guard 的思考。"
  },
  {
    "id": "t3",
    "description": "Guard 能依据可见证据监督未完成目标；目标忙碌或等待用户时不抢占、不代替确认，用户中止后暂停干预，完成后停止监督，连续两次已消费的干预无实质进展后停止自动催促。"
  },
  {
    "id": "t4",
    "description": "向目标投递的提示可识别 Guard 来源、目标和唤醒原因，沿用既有授权；多 Guard 对同一目标串行去重，陈旧请求不执行，接收结果不明时保留 unknown 且不自动重发。"
  },
  {
    "id": "t5",
    "description": "统一 CSL Agent Kit 面板固定先显示任务/Topic、再显示 Guard 的状态和下一唤醒；fullscreen 可点击打开 Guard 查看终端，所有模式有命令和键盘入口，可返回目标终端且重复打开不产生第二个会话执行者。"
  },
  {
    "id": "t6",
    "description": "查看客户端连接、断开或关闭不影响 Guard daemon 和 timer；主会话正常退出或离开原会话时停止所属 Guard，主进程异常退出后有界清理，reload 只重连且不重复创建或投递。"
  },
  {
    "id": "t7",
    "description": "Guard 的身份、角色、计划、游标和未决干预可持久保存；本地通信受控、资源与监督工具隔离、会话只有一个写入者，重连和恢复不错误绑定目标、不隐式重启旧监督或重放未知动作。"
  }
]
```
