# Pi Reviewer 的派发与验收

Reviewer 是 Pi 提供的独立审查角色。每轮使用新会话，由宿主解析模型和思考等级。委托提供要求、适用约束、建议入口和已知限制。不要传作者对话、预期结论或未经授权的材料。注册和信任配置见[使用指南](guide.md)及[权限说明](subagent-system.md)。

## 选择审查对象

| 模式 | `csl_subagent_spawn` 的 `input` | 结果归属 |
|---|---|---|
| Task | `{mode:"task", taskId, snapshot}` | 当前审查轮次。负责人核验反馈后用 `report` 登记处理依据 |
| Candidate | `{mode:"candidate", ref}` | 指定 `id`、`revision`、`digest` 的候选稿。应用需要另行授权，无法替代 Task 审查 |

两种模式的预设均可读取整个项目。只有具备相应授权时才能派发。`files` 和 `directories` 不会限缩该权限。角色不能修改原项目、改变任务状态、继续委派或批准交付。程序化 Task 客户端自行领取结果。Guard 自行管理目标评估。

## Task 审查

在 `assess` 后取得当前快照。`review.files` 是建议入口。Reviewer 对照任务事实和交付要求，追踪实际入口、依赖、状态变化和消费方，必要时检查范围外的相关文件。允许抽样。必须直接使用工作区 `read` 核实至少一段相关材料。仅搜索、查看差异、引用摘录或查阅外部资源无法登记报告。

宿主记录完整读取、部分读取、未直接读取及额外读取的文件。读取记录只能证明获取了材料。审查者还应说明检查了哪些要求、遗漏及其影响。测试须有授权。只有宿主实际提供沙箱时才能使用临时写入工具。脚本、构建产物和一次性项目副本均应放在私有临时目录。隔离 Shell 禁止联网。

## 候选稿审查

从 `read({file})` 开始逐页阅读每个候选文件，按首行 JSON 中的 `next` 继续直到 `null`。修改文件同时包含差异和拟议源码，新增文件包含源码。两者的分页位置分别追踪。`start` 从 1 开始，`column` 和 `diffOffset` 从 0 开始。搜索不能代替读页。`git_status` 和 `git_diff` 反映磁盘基准。候选模式不提供沙箱和写入工具。处理反馈前检查候选身份、基准和相关证据。

## 报告与恢复

[角色指令](../pi/agents/reviewer.md)规定职责，[审查方法](../pi/lib/subagent-review-method.ts)选择专项检查。[报告协议](../pi/lib/subagent-review-report.ts)统一定义两种模式的 JSON 格式。以 `runId` 领取结果。收到通知或执行结束均不能证明交付正确。

- 有直接证据时报告已证实的错误或遗漏。未发现问题的结论只适用于已检查范围。缺少权限或运行观察写入 `limits`。
- 对既有问题保留 TR 编号。负责人核实修复或反证并记录处置。未解决的问题继续跟踪。交付内容发生变化时重新验证受影响的要求。
- 中断后先核对当前快照、运行和已登记反馈。超时或报告无法登记时仍需检查可用发现，按[任务流程](../skills/meta/task/references/operations.md)记录实际尝试和负责人核验依据。不能把缺失报告记为审查通过。

实现见[角色装配](../pi/lib/subagent-registry.ts)、[候选读取](../pi/lib/subagent-candidate.ts)、[任务报告](../pi/lib/subagent-roles.ts)和[任务状态转换](../bin/tasks/lifecycle.js)。审查质量评估另见[对照案例](../evals/reviewer/README.md)。
