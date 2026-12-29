# Task 存储规范

项目根目录下的 `.csl-agent-kit/tasks/format.json` 必须声明 `task-storage/v3`。在空工作区执行 `csl-agent-kit tasks --workspace <绝对路径> init`。旧格式和缺少标记的非空目录会阻止初始化。仅含 `conversations` 会话归档或 `proposals` 提案目录时可以初始化。保留原始数据，另选空工作区验证新版。没有自动迁移、覆盖、双写或旧记录续跑。

任务记录位于 `tasks/<id>/task.json`，格式为 `task/v3`。长期提案独立使用 `proposal/v2`，位于 `proposals/<id>/proposal.json`。提案读写不要求初始化 Task，也不依赖 Task 格式标记。双方按 ID 关联，任务交付物链接打开当前提案。提案自身仍支持按版本查看历史。若提案上下文返回 `taskError`，成员和活动统计暂不可用。新增任务产物引用仍需验证对应任务。两个集合继续共用事务锁，提案写入中断时使用 `csl-agent-kit proposals recover`。目录相对于上述存储根。通过 [Task 操作](../skills/meta/task/references/operations.md) 查询状态、历史、计划修订与证据。不要手工编辑记录或维护 Markdown 索引。

`task/v3` 的可选字段 `alignmentTarget` 保存会话中展示的完整目标，包含 `outcome`、非空字符串数组 `doneWhen` 和可选的非空字符串数组 `boundaries`。它不代表用户授权。规划阶段独立组织 `targets` 和工程验收条件。`revise` 省略 `alignmentTarget` 时保留原值，用户目标变化时传入完整替换值，旧值随计划快照保存。没有该字段的 v3 任务仍可读取和执行，无需迁移。写入新字段后，使用严格字段白名单的旧版 CLI 可能拒绝读取该工作区。

首次登记时提交完整计划。不可再分的操作使用 `steps: []` 和 `atomicReason`。顺序步骤和有向无环图的每个本地节点必须声明 `tracking`。进度身份包括任务、计划修订、执行代次、节点和尝试次数。跨尝试复用结果前须重新核验。
