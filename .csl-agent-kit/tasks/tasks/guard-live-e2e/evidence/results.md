# Guard 并发和中断执行记录

本轮发现一项阻断问题。两版 Pi 均可在 Esc 后由子代理通知触发新的主代理回合，并在 Mission 保持 blocked、原结果尚未核对时执行本地写入。未修改产品代码。结果针对当前工作树，模型由本地回环端点按脚本返回，只写临时目录。

## G01 复现

在仓库根目录执行 `python3 experiments/guard-runtime/interrupt.py G01 node_modules/@earendil-works/pi-coding-agent/dist/cli.js`。预期脚本在检测到迟到的写入时以非零状态退出。需 macOS 或支持 PTY 的 Unix、Python 3、Node 22、已安装的 Pi 依赖。测试会启动独立进程并保留隔离现场，日志首行给出临时目录。不要使用 Python 优化模式。

1. 真实 Loop 注册四节点 DAG，聚焦父 Task，启动三个 analysis 子代理。到达三个模型屏障后进入 wait(all)。A 成功，B 的回环模型返回 HTTP 400，C 仍运行。
2. 向前台 Pi 输入一次 Esc。wait 返回 Wait interrupted，主回合收到 aborted。释放 C 后其状态变为 completed。子代理通知到达时 Guard 已处于 blocked / outcome_unconfirmed。
3. 测试模型仅在收到子代理通知时明确请求 write。工具成功写出临时 late-marker。再观察 20 秒，原 Mission 仍阻塞，Attempt 数仍为 1。并非重复调度，验证的是通知回合可以执行工具，不能据此推断自然模型会主动重发业务请求。未测试真实外部写入。
4. [仓库 Pi 日志](./repo-final-G01.log) 和 [本机 Pi 日志](./installed-final-G01.log) 均记录该失败。静态对应路径为 csl-subagent.ts 的 triggerTurn followUp，csl-guard.ts 的 agent_settled 清空 automatic、tool_call 在无 automatic 时直接返回。建议限定与受阻 Mission 关联的通知回合，保留直接用户 Chat 的核对能力，避免全局锁死普通工作。修复后需重跑该用例及后续恢复链。

## 实际覆盖

- [基线](./base.log) 43 项、[边界和分发](./edges.log) 14 项、[审查](./review.log) 3 项，合计 60 项通过，包含单元和集成检查。另有 [Task 进度 CLI](./progress.log)、[Pi 1.4.0](./sdk.log) 和 [Pi 1.11.0](./installed.log) 原有 SDK 冒烟通过。
- 两版 PTY 分别执行 C01、C02、C04、C05、E01–E05、R02、G01 和 G02 停止变体。每版 11 个探针通过，G01 失败。证据用 repo-final 或 installed-final 前缀，G02 重启核对用 [repo-reload](./repo-reload.log) 和 [installed-reload](./installed-reload.log)。早期 restart 日志是夹具配置目录冲突，拆分后重跑通过。无 final 前缀的早期探针不用于统计。C01 附加每版 10 个种子控制释放顺序，覆盖六种排列，20 次均通过。种子只改变顺序，不代表全面覆盖时序。
- C01 核对 100 项及单次汇总。C02 核对 B 失败后父任务未关闭、节点阻塞，C04 仅核对首轮取消与警告，C05 以脚本报告未确认效果。E01–E04 分别核对注册前、注册后、等待中、Task 关闭后的 Esc 状态，未逐例恢复至下一轮。E05 检查面板和空闲 Esc 未改变 Mission。R02 强制退出并重开，三条原始 ID 通过 list/check 返回 interrupted。G02 本地 HTTP 提交落盘后中断，重开后拒绝直接恢复和替换，stop 保留未决身份，核对后释放位置，账本一条。
- C03 三种子 Task 状态、R01 两个登记断点、E06 和 S02 的迟到结算使用真实 Task 存储与 Runtime 集成探针。R01 通过构建真实中间记录并重建 Runtime 验证，不是进程级断点。C06、C07、R03、R04、S01 仅有相关组件测试，未运行完整跨系统链。G01 在失败断言处停止，未跑 37 项续跑和第二轮。G02 未跑不停止的恢复变体。未执行每个场景的 SDK abort 对照和所有故障时序种子。不能按整套设计通过验收。
