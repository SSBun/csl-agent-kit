# Guard 执行系统

- Schema: topic/v1
- Id: guard-execution-system
- State: Active
- Revision: ea0a6bf6da4faaee66b15f02b8c2edc7b9c25bd16d16a48b746cf1dc3ff2c35b

## Scope

维护 CSL Agent Kit 中新一代 Pi Session Guard 的架构、目标监督、状态与面板契约。涉及状态写入、主会话与 Guard worker 的协调、计划唤醒、指令投递及兼容入口。

## Spec Context

### G1 · 单一状态来源

主 Pi 会话持有 Guard Core。每个 Guard 的命令和事实串行处理，提交后发布带版本的权威快照及相应回执。Pi 状态栏、汇总、浮窗、会话管理和兼容查看端读取同一来源。worker 负责模型与聊天，向 Core 回报事实和决定。

### G2 · 由目标驱动

进度、结束和停止条件由 Goal、完成判据及实际证据决定，无回合计数或回合上限。活跃目标上主 Agent 正常结束或因故障停下，均触发 Guard worker 评估。worker 是唯一判断目标是否达成、当前工作是否受阻和接下来如何推进的模型。Core 负责校验并执行决定。

### G3 · 单次与周期目标

单次目标未达成时，Guard 在用户授权内给出具体的后续指令，直到核验达成或需要解除阻塞。周期目标在批次仍未完成时继续推进当前批。批次完全核验后，保存证据和下一次延时唤醒，worker 休眠。到期后 worker 根据当前情况决定是否开始下一项工作。

### G4 · 可观察的监督

打开浮窗可看到事件来源、当前评估阶段、最终决定、派发回执及已安排的唤醒。监督受阻发布橙色 `need_attention`，各状态入口一致，浮窗说明原因及恢复方式。正常的计划等待保持 `monitoring`。

### G5 · 保留工作与投递边界

目标桥复查当前主会话、分支、授权、审批与未知投递。用户中止主 Agent 时暂停自动推进，主会话关闭时保存状态并退出。关闭浮窗只解除查看，保留已接受的工作。通过已有 Guard 身份接管配置、会话历史和投递账本。

## Decisions

- 以重写的执行流接管旧 Guard 的写入与状态发布。切换后移除无调用方的旧状态推断、调度和执行路径。仍有使用者的命令与界面入口接到新 Core。
- 设计从浮窗 `monitoring` 而启动回执 `configuring` 的分歧演进而来。HTML 保留完整架构、生命周期、命令执行、目标监督和交互预览。`/guard-preview` 是在 Pi 终端里核对设计的样例。
- 进程代次、快照版本、事件和投递 ID 用于并发、去重和追溯。目标是否达成由业务证据决定。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |
| [Guard 执行架构与面板 HTML](<../artifacts/unify-guard-session-state/specs/guard-execution-flow.html>) | normative | 架构、状态机、单次与周期目标执行流、Guard 面板原型及切换验收。 | d8dce193c507679a0ccb42cb2df0372265c35a424f54d2bfc709b6ffe42b0403 |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [在 Pi 浮窗预览新 Guard 执行流程](<../tasks/preview-guard-goal-execution.md>) | history | self:preview-guard-goal-execution | Pi 浮窗及事件回放的交互预览和验证。 | local |
| [统一 Guard 会话与 TUI 的状态来源](<../tasks/unify-guard-session-state.md>) | member | self:unify-guard-session-state | 重写 Guard 执行系统并清理被替代且无调用方的代码。 | local |
| [将新版 Guard 浮窗接入正式 Pi 入口](<../tasks/promote-guard-overlay-design.md>) | member | self:promote-guard-overlay-design | 让真实 Guard 浮窗使用已确认的版式与事件进度。 | local |
