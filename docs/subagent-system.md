# Subagent 2.0 组件设计与无 Task 执行

Main Agent 通过 Pi 工具委托工作。常规执行由原 Main Session 的 `SubagentRuntime.main` 管理。`task` 参数是委托文本，`taskId` 才是可选的业务关联。没有 Task Focus 时可以直接派发。子代理使用同一 Node.js 进程内的新 Agent 实例，独立上下文不提供进程级安全隔离。

## 组件与所有权

| 组件 | 输入和输出 | 权威状态与边界 |
|---|---|---|
| [Role](../pi/lib/subagent-catalog.ts) | 角色名、委托参数和宿主能力 → 已解析的配置、执行策略和准备函数 | 注册表管理定义和来源。角色声明所需能力，无法自行提升授权。内置注册与业务契约放在[组合入口](../pi/lib/subagent-registry.ts)。 |
| [Session](../pi/lib/subagent-conversation.ts) | 原会话、执行记录 → 可继续的上下文、执行顺序和前序 Run ID | Conversation 保存历史、读范围、归属和压缩状态。同一会话只允许一个执行修改历史。 |
| [Executor](../pi/lib/subagent-executor.ts) | 已授权的执行输入、信号、预算 → Run 终态、输出和用量 | Run 负责单次执行状态转换、超时、中止、截断和一次结算。[Pi 驱动](../pi/lib/subagent-driver.ts) 创建 Agent，接入模型和受限工具会话。 |
| [Permission](../pi/lib/subagent-permission.ts) | 能力集合与工具 → 校验结果 | 拒绝未知或重复工具。角色可用工具还要经过配置、宿主策略和排除列表过滤。工作区和 Worker 各自保留路径、文件版本与写入授权的操作时检查。 |
| [Messenger](../pi/lib/subagent-messenger.ts) | 待交付结果、宿主端口 → 批次、回执和交付状态 | 维护通知计时器与批次回执。等待者优先领取结果，静默 Run 不自动投递。提问和授权请求使用 [ParentChannel](../pi/lib/subagent-parent.ts)。 |
| [Store](../pi/lib/subagent-store.ts) | 父会话身份和快照 → 持久化记录 | 负责文件锁、身份、完整性与写入冲突。恢复时由协调器重建活动对象，存储层不重新执行工作。 |

[协调器](../pi/lib/subagent-runtime.ts) 维护当前父会话的 Run 集合，连接上述组件。它保留原有公开入口、快照格式、历史查询、等待组、健康统计和候选修改接口。候选内容由 `ChangeBook` 管理。核心组件不各自创建调度器。当前分层允许组件通过类型和窄接口协作，协调器仍负责组装恢复快照及处理专业能力的回调。

## 主会话与角色

[Pi 扩展](../pi/extensions/csl-subagent.ts) 按主会话 ID 懒创建常规运行时。宿主提供当前模型、权限、原会话身份、事件和结果投递。扩展收到 `session_shutdown` 时保存快照、关闭存储、停止活动执行并清除运行时。在 SDK 中仅调用 `dispose()` 不足以模拟 Pi 的关闭事件。重新打开原会话时，先前没有终态的记录标为 `interrupted`，不会自动重放。关闭等待与取消执行是不同操作。已经产生的外部效果无法通过取消撤回。

角色从 [内置配置](../pi/agents/)、用户设置目录下的 `agents/` 和项目 `.csl-agent-kit/agents/` 读取。`catalog(cwd)` 汇总角色与加载问题，`resolve` 按名称重新解析。项目角色必须按路径和内容摘要取得信任。项目配置变化会使旧信任失效。名称冲突不静默覆盖，内置和注册名保留，用户名优先于同名项目配置。

可信宿主可以用 `registry.register(role)` 注册执行实现，或在初始化时用 `registry.registerDefinition(id, markdown)` 注册与用户角色同格式的配置。可将该注册表作为 `SubagentRuntime` 第四个参数传入。`new SubagentRuntime()` 默认不注册任何角色。Pi 扩展显式注入 `builtins`。`get/list` 面向执行实现，配置角色使用 `catalog/resolve`。声明式配置可以通过 `extends` 使用已有类型的工具与输入输出协议，只能收窄权限。新执行协议仍需受信任的代码实现。自定义配置保持一次性执行，内置 Analysis 和 Explorer 支持续接。Reviewer、Evaluator 和 Worker 通过同一注册表解析，专业校验留在各自的角色准备逻辑中。

```markdown
---
name: reader
extends: analysis
description: 独立分析提供的材料
---
检查材料中的结论，列出缺少支持证据的部分。
```

在无 Task 的会话中，Main Agent 可调用 `csl_subagent_spawn`，参数为 `{"role":"reader","task":"检查这段论证的依据"}`。用返回的 `runId` 调用 `csl_subagent_wait`。需要续接时选择可恢复角色，用 `agentId` 调用 `csl_subagent_send_message`。子代理只接收明确提供的委托、授权材料与自己的历史。

## 统一执行入口

Pi 主会话、Task 和 Guard 通过同一注册表接口派发。角色适配器准备业务输入、草稿工具或证据校验函数。注册表将本次执行的权限快照交给 `environment()`，只装配明确授权的工具。预设适配器缺少的工具不会自动换成原生实现。所有执行都通过 `startPiRun()` 创建独立 Agent。历史会话中的 `engine` 只在读取归档时校验并丢弃，不能选择其他执行路径。

旧的 `candidate_read` 角色声明会被拒绝。迁移角色时先核对审查范围，`read` 可访问的范围可能更大。不要直接替换工具名来扩大权限。

## 独立角色和权限

独立角色不需要 `extends`。例如将以下内容保存到用户角色目录的 `audit.md`。宿主需要另行授权。

```yaml
---
name: audit
description: Inspect a file
permissions:
  tools:
    read: allow
    write: deny
---
Inspect only the requested file.
```

在用户设置中合并以下字段。主会话调用 `audit` 时只能读项目根目录的 `proof` 文件。自动 Mission 和通知回合不能使用这个授权入口。

```json
{"subagent":{"agent":{"environments":{"audit":{"tools":{"read":{"$WORKSPACE/proof":"allow"}}}}}}}
```

[可信客户端](../pi/lib/subagent-client.ts) 可以传入 `permissions: intersect(policy)` 和 `ports`。每次派发由注册表绑定角色声明。子级逐层收窄父级快照，还要通过调用方的角色和请求检查。`csl_subagent_spawn` 仅在绑定子派发端口时可用。子级返回结果后父级继续。授权不随历史记录恢复。

[权限规则](../pi/lib/subagent-policy.ts) 在每一层内按最后匹配项决定结果。缺失工具默认拒绝。任一层拒绝即拒绝，`ask` 需要当前操作获得批准，无批准端口时拒绝。`filesystem.read` 和 `filesystem.write` 可进一步限制原生文件操作和 Bash 挂载。限制单个工具不会自动限制其他工具。`skills`、`rules` 与工具分别授权。可信端口负责外部服务的真实资源范围，不能仅凭工具名称推断服务的副作用。`mcp__` 工具还需匹配 `mcp` 声明。通用 MCP 网关不直接透传。

[原生工具适配](../pi/lib/subagent-environment.ts) 在调用 Pi 前检查路径。递归工具要求整个目标树可用。检查与操作之间仍可能发生文件系统变化。该边界不适用于对抗能并发替换路径的恶意本地进程。[Bash 后端](../pi/lib/subagent-sandbox.ts) 要求 `mode: sandbox`、显式网络策略和可读写的 `$TEMP`。macOS 使用 Seatbelt，Linux 使用 Bubblewrap。不可用时不回退到裸 Shell。系统程序和运行库也会有读取权限。Shell 网络策略只约束该 Shell 及继承其限制的进程。

Pi 主会话的 Task 审查可通过用户设置 `subagent.reviewer.sandbox: true` 启用临时目录、原生 grep 和隔离 Bash。需要主会话启用 Bash。项目只读，Shell 禁网。Candidate 不提供此入口。宿主在受限通知回合禁止派发。审查仍须遵守当前任务的测试授权。预设角色的草稿、证据、宿主工具和交互授权继续由各自适配器约束。`host_call` 不再委托 Bash 或原生文件写入。

## 派发和恢复

`csl_subagent_roles` 返回登记名称 `registered`、通过角色发现检查的 `available` 和 `issues`。独立角色的 `toolCeiling` 反映角色与可信授权交集允许申请的工具名。具体资源、审批和工具可用性仍在准备及调用时检查。Skill 不授予工具。

普通任务用 `runId` 领取结果，并在支持 `link` 时用它填写外部引用的 `executionId`。父回合的 `executionId` 用于中断分组。可续接会话用 `agentId`。Task 审查使用快照和反馈关联，Guard 自行收取评估。中断时检查实际工具调用。写入、外部调用和未分类操作可能需要人工核实。私有草稿的编辑不会直接写入原项目。恢复前核实授权、当前证据和未确认效果，禁止自动重放。

## 并发与结果保留

1. `spawn` 解析角色、身份和预算，创建 Run。独立请求直接进入准备阶段，没有进程内全局槽位或并发队列。
2. 同一 Conversation 的 `follow_up` 在前序 Run 结束后按顺序开始。`steer` 尝试向当前执行追加指令。等待中的续接尚未取得工具资源，开始时会复查配置和宿主身份。
3. `maxRecords` 是新请求到达时的回收目标，默认 32，配置范围 1–128。只回收没有等待者且已交付或领取的终态记录。活跃执行和未领取结果可以超过目标。应及时领取结果和关闭不用的上下文。大量请求会增加内存和快照开销，供应商限流、磁盘、宿主和单次预算仍然有效。
4. 结果可以通过 `wait` 或 `waitGroup` 获取。交互式通知要等待宿主空闲并匹配回执，发送成功本身不证明结果已被消费。宿主关闭时停止自动通知。

## 组合边界

每个 Main Session 只有一个可写的 `SubagentRuntime`。协调器负责分配调用方作用域、汇总业务活动及关闭整个会话。它不再继承单个调用方的执行方法。Pi 工具、面板和中断控制只使用 `main` 作用域。各调用方拥有隔离的 Run、Conversation、消息和候选记录。它们复用执行代码、角色契约、会话存储和同一把写锁。预览只读。关闭父会话会关闭所有调用方，重开后仅恢复对应范围的记录，未结束执行转为中断。一次性角色只保留通信检查点，不恢复可调用的权限、评估结论或待答请求。

### 调用方与检索

- Pi 工具使用交互通道。`csl_subagent_spawn` 可附带 `conversationRefs` 和 `references`，每个元素形如 `{"type":"custom.ticket","id":"A-17"}`。前者随可续接会话保留，后者仅用于本次运行。`csl_subagent_list` 和 `csl_subagent_sessions` 可用 `references` 做精确交集查询。Task、节点、执行和审查标识由宿主补充。引用不授予权限。
- 可信扩展代码通过 [connectSubagents](../pi/lib/subagent-client.ts) 取得程序客户端。宿主绑定稳定调用方名、进程内身份令牌、允许角色和请求检查函数。首次绑定后，同一运行时拒绝其他令牌冒用该名称。扩展属于可信代码，不能直接把模型输入当作客户端策略或允许模型注册客户端。
- `spawn`、`steer`、`followUp`、`reply`、`wait`、`waitGroup`、`cancel` 和 `close` 只操作本调用方记录。`subscribe` 通知重新读取，`messages` 和 `inspect` 返回当前进度、请求与保留历史。文件授权默认拒绝，须经调用方策略及宿主检查。`recovery` 检索遗留记录，`acknowledge` 只确认检查，不重放工作。直接领取不会触发 Main Agent 对话。订阅者自行退订，不能依赖每条事件恰好送达一次。

### Task 与 Guard

[Task 审查入口](../pi/lib/task-subagent.ts) 校验当前待审快照。聊天委托由 Main Agent 等待和处理。程序委托返回审查句柄，调用方自行等待和确认。两条路径使用同一 Reviewer 契约，Task 继续管理反馈及采纳。候选审查沿用原有草稿范围。

[Guard 适配器](../pi/lib/guard-subagent.ts) 使用独立调用方。单 Task 评估将 Task 作为证据对象，传入审查材料及平台、架构和 Node 版本。聚合评估使用无工具角色。两者均无 Main Agent 对话、环境变量副本或主通道通知。普通业务的取消与查询不包含 Guard。Guard 暂停、停止、超时及父会话关闭时停止相应评估。

Guard 查询当前 Task 相关业务活动，先检查执行、待回复请求、交付和未领取结果。已登记的审查报告按 Run ID 排除。需要人工处理的异常在业务空闲后暂停监督。缺少状态来源时不审计。收到评估结果后比较 Mission 修订、业务轮次和事实快照，再决定是否通知 Main Agent。保留 Messenger 的 50ms 合并与消息接收确认，不增加固定的空闲延迟。

## 可复现验收

默认验收使用确定性协议夹具，不运行本地推理。选择 `SUBAGENT_LIVE=1` 后，脚本通过临时回环适配器把合成委托、工具定义和样例数据发送至 DeepSeek 官方 API，可能产生费用。运行环境须提供 `DEEPSEEK_API_KEY`。请求指定 `deepseek-v4-flash` 和 `low`，缺少凭据或服务拒绝时直接失败，不切换模型。

先确认最新已安装的 Pi，将 `PI_SDK` 指向该安装的 `dist/index.js`。在仓库根目录运行 `bash tests/run-subagent-isolated.sh`。设置 `TSC_JS` 为 TypeScript 编译器入口可同时运行类型检查。脚本使用临时源码副本、独立 HOME 和指定 Pi 的依赖，退出后删除临时副本。要求本机已有 npm 布局的 Pi 及项目依赖。

- [组件检查](../tests/subagent-components.test.mjs) 分别覆盖角色发现与信任漂移、历史归属、执行终态、工具权限、消息回执和存储恢复。
- [Main Agent SDK](../tests/subagent-main.e2e.mjs) 只加载 Subagent 扩展。两个子代理都到达模型请求后才放行，随后检查组等待、原会话重开、历史隔离、续接、关闭和取消。
- [Pi CLI](../tests/subagent-cli.e2e.mjs) 启动真实 Pi 子进程，显式加载正式扩展，检查派发、子代理响应和领取结果。模型请求只发往本机回环地址。
- 回归覆盖连续十批各 32 个执行、单批 33 路重叠、等待中断、工作区和候选修改。脚本模型使工具选择可重复，不能推断真实模型自主规划质量。SDK 重开场景是同进程正常关闭，未覆盖主机崩溃或跨系统恢复。
