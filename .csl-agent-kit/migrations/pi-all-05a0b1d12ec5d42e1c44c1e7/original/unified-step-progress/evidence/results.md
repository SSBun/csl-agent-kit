# 统一进度验证

- 在仓库根执行 `node --experimental-strip-types tests/task-progress-e2e.mjs`，通过。真实 CLI、脚本、Pi 计划与历史页读取同一日志。全程 82 个事件，含前 49 个事件的连续性断言及最后完整历史校验。TR-1 验证并行步骤逆序上报后的暂停概览和文本。TR-2 验证任务及单步骤暂停、阻塞、重新派发后，旧脚本被拒，其他并行脚本继续生效。验证重置后旧脚本失效。进度不改主记录，校验重复写入、纠正、三种模式、计划修订和旧写入者隔离。首次运行暴露跨入口对象字段顺序导致重复事件，已修复并复跑。
- `node --test tests/task-storage-v2.test.js` 通过 14 项，含中断恢复与提案归属。`node --experimental-strip-types --test tests/pi-task-overlay.test.mjs` 通过 12 项。Node 在直接加载 TypeScript 时提示未声明模块类型。
- `node evals/scripts/evals.js check skills/meta/task` 无警告通过。CLI 安装预演和入口语法检查通过。
- 在仓库根显式运行同目录的 `flash.mjs`。使用 DeepSeek V4.1 Flash low，三次独立请求生成计划和两次操作，宿主执行真实 CLI，原始结构化动作和回读见 `flash.json`。最终一次得到单一 100 项步骤，累计 2、4，版本保持 3。合成输入，无真实外部操作，未覆盖自主上报时机、完整交互式终端或长时间负载。
- 迭代中早期计划分别有 4、3 步，第二轮包含宿主负责的准备与对账。明确分工后模型曾返回完整命令而非单词，修正适配器说明。一次复测生成未支持的 evidence.verified 被 CLI 拒绝，补充了允许字段说明后重测通过。不同轮次的提示有变化，不能据此推算成功率。
- 删除旧命令、归档读写和旧文件 `bin/tasks/checkpoint.js`、`pi/lib/task-checkpoint.ts`、`skills/meta/task/references/checkpoints.md`。未迁移旧日志。已存在的任务快照中的旧字段仅允许通过结构读取，旧事件不支持新历史校验。
