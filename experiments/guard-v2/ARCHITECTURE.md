# Guard 2.0 组合架构与安装验收

[正式扩展](../../pi/extensions/csl-guard.ts) 使用[生产模块](../../pi/guard-v2/)。本目录的 src 链接指向同一实现。不要将两个监督者同时绑定到同一主会话。自动化测试使用临时目录，不读取旧 Guard 数据。

## 运行方式

先确认本机最新安装的 Pi SDK。以下命令适用于全局 npm 包为最新版本的环境。本次使用 Pi 1.11.0 和 Node 22.22.3。SQLite 和模拟计时器仍为 Node 实验接口。

```sh
export PI_SDK="$(npm root -g)/@earendil-works/pi-coding-agent/dist/index.js"
node --test experiments/guard-v2/test/*.test.mjs
node --test experiments/guard-v2/test/*.integration.mjs
node --test --test-concurrency=3 experiments/guard-v2/test/*.e2e.mjs
# 真实模型用例需要 DEEPSEEK_API_KEY，将合成证据发送至 DeepSeek，可能产生费用。安装验收需要 npm 离线缓存。
node --test experiments/guard-v2/test/deepseek.live.mjs
node experiments/guard-v2/test/premerge.live.mjs
for mode in esc parallel parallel-esc review; do python3 experiments/guard-v2/test/terminal.py "$mode" || exit 1; done
```

## 分工

[组合入口](src/connect.mjs) 创建一个 [协调器](src/runtime.mjs)。五个能力之间没有互相导入。

| 能力 | 接口 | 边界 |
|---|---|---|
| [Observer](src/observer.mjs) | watch、capture | 订阅执行事件，只读取得事实及摘要 |
| [Scheduler](src/scheduler.mjs) | arm、cancel、next | 时钟、计时器、错过窗口计算 |
| [Evaluator](src/evaluator.mjs) | gate、evaluate | 确定性准入、证据评估、缺口判断 |
| [Messenger](src/messenger.mjs) | notify | 传递指令和身份，单次领取，核对回执 |
| [Mission Store](src/mission-store.mjs) | current、append、history | 按父会话保存监督历史，比较版本后原子提交 |

协调器持有 Mission 状态转换权限。它读取当前事实，等待评估，再核对事实、版本和期限，先保存 Attempt 后投递。业务操作由 Main Agent 执行。单次消息领取只在当前宿主内有效。进程退出后，未结算的 Attempt 必须先核对。停止请求遇到未知效果时保留席位。核对时需提供对应 Attempt 的结果和证据。Guard 不审批主代理的工具调用，也不评估业务操作风险。

## 五种配置

[配置层](src/composition.mjs) 组织目标作用域、时间触发的用途和终止条件。间隔调度首轮立即检查，间隔单位为毫秒，期限为绝对时间。五字段数字 Cron 配合 IANA 时区使用，从下一个匹配分钟开始，跳过夏令时缺失时刻，允许回拨的两个时刻分别触发。固定频率支持跳过或合并，延迟模式从结算时计算下一轮。以下每项可单独用 `node --test` 运行。

| 组合 | 触发和目标 | 测试判据 |
|---|---|---|
| [Goal](test/goal.e2e.mjs) | 绑定任务，任务事件，Mission 目标 | 发现遗漏、重开同一任务、修复后达成 |
| [Loop](test/loop.e2e.mjs) | 定时开启独立 Run，无目标 | 两个独立任务，只按轮次结算，不调用目标评估 |
| [Hybrid A](test/hybrid-a.e2e.mjs) | 定时开启 Run，Mission 目标 | 每轮前后检查累计证据，达到两项后提前停止 |
| [Hybrid B](test/hybrid-b.e2e.mjs) | 定时开启 Run，每轮独立目标 | 第一轮修复完成后才开启第二轮，每轮单独验收 |
| [Hybrid C](test/hybrid-c.e2e.mjs) | 同一任务，事件加定时检查，绝对期限 | 定时继续同一任务，或到期停止并保留未完成状态 |

## 测试范围与替换条件

[Pi 连接器](src/pi-session.mjs) 订阅真实会话的 Agent、Turn 和工具事件，接受宿主额外的只读事件源。`begin` 和 `receipt` 由受信宿主提供，必须按实际效果判定。`restore` 只能在原进程已退出并取得独占会话后调用。解除订阅不会取消已发生的外部操作。

[隔离宿主](test/pi-host.mjs) 每例独立启动真实 SDK 会话和回环模型，工具直接使用真实 Task v3。只授予一个本地工具。目标按文件内容或完成数量判断。需要审查的测试任务使用审查不可用路径。中止测试调用 SDK abort，写入后重新打开原 Pi 会话。进程崩溃另由独立 Node 子进程刷盘后退出验证。并发测试使用可控事件，未模拟真实并行子代理。

[终端测试](test/terminal.py) 单独加载 [隔离扩展](test/sandbox-extension.mjs)、Task Session 和 Subagent。使用真实 Pi CLI、PTY、Esc 字节、三路并行执行和 Reviewer 文件读取。模型请求由回环脚本控制。扩展只为测试开放限定工具、固定任务、聊天管理和只读状态通知。它在回合结束后保持等待以隔离单次观测。这里的权限、UI 和锁验收只覆盖该宿主。独立进程争用同一会话锁时应拒绝第二个写入者，原进程退出后可重新取得锁。

[真实模型评估](test/deepseek.live.mjs) 请求 DeepSeek V4 Flash，推理等级为 low，分别检查证据可访问性与要求是否满足，包含提示注入样例和真实 Task 修复。模型对提示词和样本敏感，不能授予执行权限或直接解除未知效果阻塞。

[安装测试](test/premerge.live.mjs) 离线安装未经修改的 npm 包，执行生命周期脚本及两次 CLI 注册。SDK 夹具位于包外。正式终端通过 Pi 自动发现扩展，覆盖五种组合、主代理工具调用、面板、子代理、审查、进程重启和禁用场景。终端模型为本地回环脚本，独立 Evaluator 实际读取文件。单独运行终端脚本使用上面的隔离宿主。
