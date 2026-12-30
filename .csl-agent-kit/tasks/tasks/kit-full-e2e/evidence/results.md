# CSL Agent Kit 综合验收

## 环境与版本

macOS、Node 22.22.3、Pi 1.11.0。在临时目录复制工作区源码和未跟踪的 Guard 文件，使用隔离 HOME、Pi 和 CSL 数据目录。仓库基线 `15036dbc`。摘要开头的两个 Git 树标识仅对应隔离副本。`src` 是首次取样，`latest` 包括测试期间更新的 Guard 面板。后续页脚等并发改动不在结论范围内。使用确定性模型响应、回环服务和真实 Pi 进程。未调用本地模型，无 DeepSeek 密钥。未验证 Linux Bubblewrap 和真实外部服务。

## 原始结果

- `npm run test:all` 首次在 Hooks 的 Swift 与 commit 示例断言失败。单项连续三次通过，两个快照的完整复跑均通过 287 项，另有 Task 进度脚本通过。未确定首次失败原因。
- 补充 Memory 更新及文件保护 8/8，角色脚本、安装预演、两次 TypeScript 检查通过。Skill 校验 8 通过、4 个上下文预算警告、0 失败。
- `SUBAGENT_PTY=1 bash tests/run-subagent-isolated.sh` 裸运行时 2/2，集成 85/85，终端 6/6。Guard 测试、集成和端到端 63/63。这些集合与总套件有交集。额外角色目录检查验证无授权角色可发现但不可派发，授权交集只保留 read。六组模拟工具事件检查了执行记录到中断判断和通知限制的路径，未产生真实外部效果。
- `GUARD_LIVE_JUDGE=0 node experiments/guard-v2/test/premerge.live.mjs` 首次失败后显式指定余下模式分批执行。两份原包终端均为 10/12。Goal、Loop、Hybrid A/B/C、parallel、parallel-esc、restart、resume、disabled 通过。首次安装 SDK 8/8。重跑时对照包摘要。
- `node evals/memory/concurrency.js` 四轮中两次在混合反馈写入和检索时出现 STORE_BUSY。失败输入编号 35 和 32 属于最后一组并发读。`bin/memory/core.js` 的 data_version 检查发现读取期间数据变化，脚本只处理 REVISION_CONFLICT。未发现可据以认定数据损坏的证据。图谱生命周期通过。
- `node evals/memory/lifecycle.js` 使用 git 对象 `fa0e15d` 构造历史数据。两种 SQLite 配置都在 128 字节预算失败。按现有 Skill 的预算约定单独断言 BUDGET_TOO_SMALL 后，其余流程均通过。用 512 字节响应移除 items 内容后估算外层占 144 字节。

## 安装包对照

`review` 的脚本依赖首条提示词含 reviewer，未触发读取。临时改用当前协议中的 review.ledger 后，直接读取、反馈登记和负责人报告通过。`esc` 已暂停并显示面板，随后等不到 `/guard stop` 的 readonly 事件。将面板关闭后的固定休眠改为同样 0.4 秒内持续读取 PTY，原 Esc 按键不变。两处调整仅在外部测试驱动中生效。第二份相同 SHA-512 安装包在对照中 SDK 8/8、终端 12/12。不能把该结果计为原脚本通过，也不能据此排除其他终端时序问题。

详见[执行摘要](summary.log)及[仅用于诊断的测试驱动差异](diagnostic.patch)。未修改仓库业务源码或正式测试。
