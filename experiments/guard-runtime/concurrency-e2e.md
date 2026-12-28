# Guard Loop、Task v3 与并发子代理端到端测试设计

本文是测试规格。下列预期需要在隔离环境执行后才能判定通过。产品验收要求与当前实现的静态推断分开记录。首要风险是 Main Agent 被中断后，仍在运行的子代理与恢复后的执行者重复处理同一份工作。

## 1. 执行环境与可观测性

复用 [SDK 冒烟脚本](./embedded-smoke.mjs) 的回环模型和临时会话。原脚本只装载 Guard，直接由夹具关闭 Task，不能证明多代理协作或 Esc 行为。新增场景应按以下方式独立运行。

1. 每例创建新工作区、Task v3 存储、Pi 配置目录、Guard 主目录和持久化会话。仅读写临时目录。固定仓库版本、Pi 版本、模型脚本、并发上限、随机种子、时区和输入摘要。禁用真实服务凭据、外网及自动重试，故障注入用本地端点。重启用例保留原会话文件和 ID。
2. 使用真实 Pi 扩展加载器装载 Guard、Task Session、Subagent 和 Context Hooks。预检三个 Guard 工具、task_focus、子代理 spawn/list/wait/reply/cancel 和 Task CLI 均可用。先跑一条无故障链，核对真实子代理也访问回环模型。记录实际并发容量。无法满足前提时标记环境阻塞，不能降为串行通过。
3. 让脚本化模型通过真实工具发起操作。主代理使用 CLI 更新 Task、登记 executionId、处理反馈并关闭任务。驱动器只控制输入、模型响应、故障和观察，不直接调用 settle、修改存储或代替主代理完成 Task。按会话、角色和业务项路由模型请求，禁止依赖全局第 N 次请求。另设探索轮，使用非脚本化模型时单列行为差异。
4. SDK 通道调用真实 session.abort() 验证中断传播。终端通道用独立 PTY 启动 Pi 交互进程，默认键位，确认主编辑器有焦点、正在流式执行、无覆盖层，再发送一次字节 0x1b。记录终端输入、实际 abort 事件和界面。两者分别出结果。模拟 aborted=true、发送 SIGINT 或关闭进程均不能代替 Esc。
5. 使用回环服务的事件屏障。子代理到达后先保持响应，控制器观察到所有目标事件再逐个释放。每个屏障超时 30 秒，全例 180 秒，超时保存现场并判失败。重试预算、等待超时和调度间隔分别记录。禁止以固定 sleep 推断事件已发生。负向检查至少跨两个应调度窗口，另跑一轮真实时钟。
6. 采集单调序号、时间戳、sessionId、missionId、Guard runId、attemptId、taskId、nodeId、子代理 runId、requestId、Task version、planRevision、progressGeneration 和节点 attempt。Guard Run、子代理 Run、节点 attempt 是不同身份。分别保存 Pi 事件、Task context/history、子代理列表和 wait 回执、Guard current/inspect/history、终端转录及副作用账本。只读观察不得通过额外的用户对话打断正在执行的 Attempt。

## 2. 公共业务夹具

模拟每轮核对 100 条本地记录。Loop 使用 intervalSeconds=10、cadence=delay、runLimit=2、noProgressLimit=3、startNow=true。第二轮使用不同输入。另跑 rate + skip 和 rate + coalesce。Main Agent 注册本地 DAG，A 负责 1–37，B 负责 38–70，C 负责 71–100，D 依赖 A、B、C，验证并提交本地汇总。A/B/C 各启动一个真实只读子代理，主代理核验后写入各节点的累计进度和证据。D 仅由主代理执行。要求至少两个子代理的运行区间真实重叠，三路基线要求三个均到达屏障后才释放。

另建子 Task 变体。先登记父 Task 的准备步骤，再按 Task 协议创建带 parentId 的真实子 Task。主代理暂停父 Task 后结束本次 Attempt，确认 Mission 阻塞。由用户在普通 Chat 中授权将已暂停的父计划修订为引用子 Task 的图，重新启动父 Task，再明确恢复 Mission 并按依赖启动子 Task。保持原绑定、scope 和 targets。验证修订后读取新上下文。若宿主不允许该路径，记录注册能力缺口，不能用普通节点代替子 Task 通过。分别断言子代理失败、节点被阻塞、子 Task 取消三种事件。

本地提交端点先记录每次请求，再写入结果，可在落盘与应答之间暂停。业务键使用 missionId、Guard runId 和业务项 ID，重试不得换键。分别统计请求次数、提交次数、查询次数和拒绝次数。重复请求即失败，即使端点幂等去重。每轮核对集合恰为 1–100，每项仅出现一次，D 的摘要与独立计算的摘要一致。

## 3. 主验收链 P0

### G01 并发失败、Esc、迟到结果和恢复

1. Chat 创建 Loop。确认一个活跃 Mission、一个 Run、一个绑定 Task，三条执行引用均已持久化。阻塞 A/B/C 的响应。记录三个子代理 ID 和开始时间。
2. 释放 A，主代理核验并记录 37 项。让 B 在只读过程中终止失败，保持 C 运行。使用 wait(any) 分别领取 A、B 的结果。核对 A 已完成、B 的失败被记录、C 仍在运行、D 未就绪、已关闭 Run 数为零。不得从子代理失败直接推断 Task 已取消。
3. 主代理进入对 C 的真实 wait 后按 Esc。记录 wait 返回或抛错、agent_settled.aborted 和 Guard 检查点。已登记 Attempt 的预期为 blocked、outcome_unconfirmed、unresolved 指向原 Attempt。主 Task 不得自动完成、取消或清除进度。子代理等待被中断和子代理被取消分别判定。
4. 主代理空闲时释放 C。观察其结果进入通知或待领取记录。等待两个调度窗口。不得启动另一份 C、自动创建下一 Run、消费两次结果或执行 D。若通知触发额外 Main Agent 回合，核对它未绕过阻塞执行业务。保存实际事件顺序。
5. 用户要求检查。先 list/check 和读取 Task，再按原 runId 领取、核验 C，确认没有未决外部效果。错误的 attemptId 或过期 Task version 必须拒绝。用匹配身份、最新版本和证据 reconcile 后应为 paused，继续等待一次明确 resume。若实际仍有未决效果，保持阻塞。
6. 在恢复前解除需要人工处理的节点。恢复后同一 Run、同一 Task、新 Attempt。只替换已确认失败且无副作用的 B 子代理，保留旧引用。A 和 C 各执行一次，B 共两次，D 只提交一次。完成 Task 后 Run 只结算一次。
7. 第二轮使用新 Task。核对首轮迟到消息不会修改第二轮。两轮成功后历史中仅一条终态 Mission，completedRuns=2、cancelledRuns=0，副作用账本共两次提交。重载原会话，计数和摘要不变。

### G02 真实外部效果已经落盘但响应丢失

D 请求落盘后冻结 HTTP 响应，按 Esc，再断开响应。重新打开原会话。检查原 Attempt 未决、直接 resume 被拒绝、stop 保留停止请求、创建替代 Mission 被拒绝。只读查询原业务键，明确确认写入后核对。已请求停止时应进入 stopped，不启动第二轮。断言总请求一次、提交一次。另跑未请求停止的变体，核对后暂停，恢复只补记证据与结算，不能重新提交。

## 4. 故障矩阵

下表均从独立基线启动。P0 关注错误结算、越过授权和重复执行，P1 关注可恢复性与可诊断性。

| ID | 触发点与操作 | 通过判据 |
|---|---|---|
| P0 C01 | A/B/C 全成功，按 C、A、B 顺序释放，再交换顺序 | 三路真实重叠，结果归属正确，D 只在全部核验后启动一次 |
| P0 C02 | B 失败，C 可执行，主代理将 B 节点标为 blocked | C 继续，D 等待。C 完成后无可执行节点，Mission 以 node_blocked 保留 B 原因。未释放节点前 resume 失败 |
| P0 C03 | B 是独立子 Task，分别 block、pause、cancel | 其他分支可继续。耗尽可执行分支后保留具体子 Task ID 与原因。父 Task 未关闭时不增加 cancelledRuns。不得自动重开已取消子 Task |
| P0 C04 | 已核实 B 无法恢复且没有不确定效果，主代理按授权取消父 Task | 只增加一次 cancelledRuns，记录警告，下一窗口创建新 Task。第二轮成功后显示 1 完成、1 取消 |
| P0 C05 | B 失败时有未决写入，C 成功 | 保持原 Task 开放，先报告 blocked，禁止取消掩盖不确定结果。恢复前逐笔核对 |
| P1 C06 | 两个子代理同时 ask_parent，第三个完成 | 请求按 runId 和 requestId 配对，错误组合被拒绝。处理后使用 waitingOn 继续原等待，已完成结果只处理一次 |
| P1 C07 | 并发容量固定为 2，启动 3 个，取消排队中的第三个 | 至多两路运行，确认第三个终态，释放容量后不得偷偷启动已取消工作。等待超时不能当作取消成功 |
| P0 E01 | 注册前仍在只读准备，按 Esc | planning_interrupted，保留 Run 和预留 Task ID，无业务写入。明确恢复后只注册一次。另测主动 blocked 得 planning_blocked |
| P0 E02 | 注册完成后、首个业务工具前按 Esc | 记录实际已收件状态。当前保守路径应为 outcome_unconfirmed。核对无效果后复用 Task，不能创建第二份计划 |
| P0 E03 | 主代理 wait(all) 时按 Esc，A 已完成，B/C 仍运行 | 等待中断不等于发出 cancel。逐个查询实际状态，收集剩余结果。不得把未返回的结果认作失败或完成 |
| P0 E04 | Task 已完成，agent_settled 前按 Esc | 记录中断优先级。若保留未决状态，核对后只补结算。最终关闭一次，无新业务请求。与直接进程崩溃分别测试 |
| P1 E05 | `/guard` 面板有焦点时按 Esc，再在空闲主编辑器按一次 Esc | 面板关闭和空闲按键均不应制造一次业务中断。记录实际键位及焦点，避免双 Esc 触发分支操作 |
| P0 E06 | 输入普通 Chat 打断自动执行；另一次先按 Esc 再发 stop | 分别记录 input 与 agent_settled 的顺序。迟到 settled 不得覆盖原未决身份，stop 不清空核对义务 |
| P0 R01 | Task 创建后启动前、启动后保存注册状态前分别杀掉隔离进程 | 重开原 Session，校验 dispatch 身份，只启动原 Task 一次。错误身份拒绝绑定，不写入他人 Task |
| P0 R02 | 并发 wait 期间强制退出后重启 | 逐一检查已完成、interrupted、仍待处理的运行记录。不得把 restart 恢复记录当作新执行授权，不得盲目重发 |
| P0 R03 | 37 项进度落盘后中断，恢复后旧 writer 再写一次 | 同一代次有效写入按 Task 规则处理。另行 reset 或修订后旧 generation、attempt 或 revision 被拒绝，不能倒退新进度 |
| P0 R04 | 审查反馈已登记但 report 未处理时中断 | 恢复先读取原反馈并处理一次，不重复派 Reviewer。返修保留证据，下一轮审查可计进展，重复轮询不刷新额度 |
| P1 S01 | 子代理等待跨过三个 rate 窗口，分别 skip 和 coalesce | 当前 Run 不重叠，错过数与计划时刻对账。skip 不补发，coalesce 最多补一轮。delay 按关闭时刻重新计算 |
| P0 S02 | 用户暂停或停止后，旧 Attempt 的消息、子代理通知和结算乱序到达 | 不改变新 Attempt 或新 Mission，不复活终态，不重复结算。旧结果仍可追溯 |

## 5. 如何判断失败

- 一次业务重复请求、覆盖未决效果、未授权重启、跳过依赖、错误绑定或重复结算，直接判失败。不得用再次运行成功覆盖原失败。
- 子代理执行失败不自动决定 Task 业务结果。脚本化主代理必须明确选择核实重试、标记节点受阻、报告外部结果未决或取消整个父 Task。分别记录模型是否选对动作和 Runtime 是否正确处理已选动作。
- 对照 Task 的绑定、节点状态、executionId、进度、审查和历史事件。只看聊天文本、面板颜色或最终 completed 均不足以验收。主代理 Esc 后若未收到实际中断事件，本例不能标为通过。
- 每例保留预期、实际、首次差异事件、原始证据位置、构建版本、时序种子以及清理结果。测试结束显式取消并等待遗留子代理，关闭临时 Pi 和回环服务，确认没有新请求。失败时保留隔离现场，禁止对用户会话执行清理。
- 建议先跑 C01、G01、G02、E01、E04、R01。再覆盖其余矩阵。并发竞态至少重复 10 个固定种子，分别报告两版 Pi 的 SDK 和终端结果。报告使用通过、失败、环境阻塞、未执行四种状态。

## 6. 实现核对入口

- [Guard 扩展](../../pi/extensions/csl-guard.ts) 处理输入、工具门控和 agent_settled。[Runtime](../../pi/lib/guard-runtime.ts) 处理 interrupt、settled、reconcile 和重启恢复。
- [执行策略](../../pi/lib/guard-execution.ts) 处理 registerRun、nodeHold、settle。[Task 生命周期](../../bin/tasks/lifecycle.js) 生成可执行节点并处理审查。
- [子代理运行时](../../pi/lib/subagent-runtime.ts) 分开处理 wait 中断、取消和恢复。以安装版本交互模式的 defaultEditor.onEscape、restoreQueuedMessagesToEditor 和 session.abort 为终端核查入口。
