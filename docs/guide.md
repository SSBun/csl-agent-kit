# 配置与进阶使用

[返回项目首页](../README.md)

本文补充安装选项、规范入口和 Pi 常用功能。具体技能行为以对应 `SKILL.md` 为准，持久数据位置以[统一存储规范](storage.md)和实际读写方为准。

## 源码检出与技能安装

本仓库的 `skills/meta/` 是随包分发的普通目录，保留 Task、Agent、archive、任务共享库及内置 SOP。源码检出不需要 Git 子模块。核心扩展与 Hooks 直接读取本包资源，无需独立的 CSL Skills 仓库。

非核心 Skill 由独立的 `csl-skills` 仓库维护，可在该仓库运行 `npm ci` 和 `npm run install:skills`。

内置 `inner:code-inline-review-commit` Hook 及其专用薄入口已移除。独立的 `commit-guard` Skill 仍可手动使用。

## 安装选项

```bash
pi install npm:@ssbun/csl-agent-kit
```

CSL Agent Kit 仅支持 Pi。开发时可在仓库根目录执行 `pi install .`。安装或更新后使用 `/reload`。

如需预览本地 CLI 的安装动作，运行 `csl-agent-kit install --dry-run --json`。`csl-agent-kit install` 仅注册当前包目录。安装目标固定为 Pi，无需指定目标或确认参数。安装器不再读写旧选择，不会卸载用户已有的集成。请在原宿主自行管理旧安装。Pi 中的模型提供商配置不受影响。


## 规则、SOP 与 Hook

| 内容 | 权威入口 | 作用 |
| --- | --- | --- |
| Agent Rules | [agent-rules](../skills/meta/agent-rules/SKILL.md) | 内置、用户、项目三层持久规则。 |
| SOP | [agent-sops](../skills/meta/agent-sops/SKILL.md) | 按适用场景读取的流程与规则；同名时项目优先于用户，用户优先于内置。 |
| Agent Hooks | [agent-hooks](../skills/meta/agent-hooks/SKILL.md) | 在支持的生命周期事件注入提示或执行脚本。 |
| Task 确认偏好 | [task-mode](../skills/meta/task-mode/SKILL.md) | 会话、项目、全局逐层覆盖；默认 `confirm`。 |

用户 Rules 位于 `<data-root>/agent-rules.md`，项目 Rules 位于 `.csl-agent-kit/agent-rules.md`；项目 `AGENTS.md` / `CLAUDE.md` 仍由宿主读取，不属于该 Rules 系统。用户 SOP 位于 `<data-root>/sops/`，项目 SOP 位于 `.csl-agent-kit/sops/`。跨会话指令可通过用户数据根 `hooks/` 中的 `session-start` Prompt 规则持久化。

Pi 在 `session_start` 运行启动规则，并在后续轮次复用提示词区段。`/reload` 会重新加载这些规则，Task 确认偏好每轮重新读取。

Pi 按消息、任务和文件线索发现 SOP。`inner:sop-candidates` 控制自动候选及对应提醒，`sop_search` 可按需查询或分页浏览目录。Agent 应读取适用的 SOP 全文，并验证完成条件。

先在会话内对齐目标，再由主代理提交完整计划并启动 Task。任务保存执行日志、验收证据和审查记录。长期 Proposal 保存共享规格。关联提案不授予执行权限，完成成员任务也不会自动归档提案。旧存储的处理见[存储规范](storage.md)。

## Pi 资源与命令

在本地仓库执行 `pi install .` 可安装开发副本。包声明核心 `skills/`、`pi/extensions/` 与 `prompts/`；原生技能入口为 `/skill:技能名`，技能命令扩展还提供部分短别名。以下命令依赖对应扩展已加载：

| 入口 | 用途 |
| --- | --- |
| `pi config` / `pi config -l` | 管理全局或项目级技能与扩展启用状态。 |
| `/csl-settings` | 配置审查模型、思考强度、Task 确认偏好。 |
| `/task-mode` | 查询或修改确认偏好。 |
| `/tasks` / `/task-focus` | 查看任务与当前会话关注。 |
| `/preset` / `/preset list` | 选择模型与思考强度预设。 |
| `/quick <prompt>` | 用 `quick` 预设执行一次请求后恢复原模型。 |
| `/fast status` / `/fast` | 查询或选择 OpenAI Codex 请求速度档位。 |

### 查看任务成果

在 `/tasks` 中打开任务，用 Tab 切换详情。Results 按目标列出交付物、验收依据、验证结果与限制。记录了证据仅表示已有观察，不能代替最终验证。使用示例、迁移影响和后续建议来自任务摘要。按 `F` 查看全部交付物，上下键选择，`p` 复制路径或引用，Enter 预览，`O` 用默认应用打开支持的文件或链接，Esc 逐层返回。文件预览读取工作区当前版本，可能与交付时不同。

在 `/tasks` 顶部切换到 Artifacts（产物）标签，可集中浏览当前项目的任务文档。也可以用 `/tasks artifacts` 直达该标签。列表按任务 ID 和文件名排列，旧版任务没有结构化标题时只显示文件名和任务 ID。命令后可加关键词，例如 `/tasks artifacts review report.md`，所有关键词都要在文件名、任务 ID 或任务标题中匹配。筛选不读取正文。用上下键选择，Enter 预览，`O` 打开，Esc 返回或关闭。

任务已有可读文档时，详情会显示 Artifacts（产物）。用上下键选择，Enter 预览，`O` 打开。该页只显示 `.csl-agent-kit/tasks/tasks/<task-id>/artifacts/` 直属的非隐藏 `.md` 文件，按文件名排列，有交付物标签时一并显示。辅助脚本、日志和原始数据放在同级 `evidence/`。这些目录仅在需要存放文件时创建。此约定不要求生成文档，也不移动项目文档、独立对话归档或历史文件。原先登记的交付物仍可从 Results 查看。

Review 在有独立审查要求、报告或开放问题时显示。先看仍开放的问题，再看最新报告的风险和检查范围。Closed 表示后续报告有处置记录，且问题已离开开放清单。处置可能是修复、反证或其他结论。只需自检的任务在 Results 展示验证状态。History 优先列出决策、理由和替代关系。

有详细记录时，按 `D` 展开或折叠命令证据、审查轮次或完整事件。`Y` 复制完整分区，`m` 复制任务 Markdown，均包含折叠的证据。复制到外部前请检查内容。

初次安装或更新扩展后执行 `/reload`；这不会下载新版扩展，也不能保证旧模块缓存全部刷新。

### 子代理与委派权限

加载 Pi 扩展后，可让主代理调用 `csl_subagent_spawn`，例如传入 `{"task":"梳理可用命令","files":["package.json"]}`。用 `csl_subagent_list` 查看当前会话的运行，向 `csl_subagent_wait` 或 `csl_subagent_cancel` 传入 `{"runId":"返回的编号"}`。取消等待不会取消执行。取消执行后用 wait 确认终态。

普通角色默认使用当前模型，Reviewer 按审查配置选择模型。每次派发都可能产生额外费用。只传入获准发送给该模型的材料。默认分析通过 Pi 的 read 附加文本，最多 8 个文件，每个 48 KiB，总计 96 KiB。默认分析可向调用方提问和报告进度。主会话的扩展请求钩子不会自动继承。

Pi 为注册角色创建内存中的 AgentSession。Analysis 处理附件并与调用方通信，Explorer 使用 CSL 的只读工具，Worker 只编辑私有草稿，Reviewer 独立检查原项目，可按授权使用临时空间。Guard 通过自己的客户端收取 Evaluator 的结果。Agent 接收本次明确委派的能力。子会话不会自行发现项目资源或重启扩展。Pi 可能在提示中加入工作目录与模型信息。CSL 负责调度、存档、上下文压缩、预算和交付。

每次运行都需要 Pi ModelRegistry。角色定义不接受 `engine` 字段。已有角色文件需移除此字段并重新核对项目角色信任摘要。续聊时，旧存档的消息也会载入新的受限会话。会话初始化失败时停止派发，不会重放请求。Worker 沿用 Explorer 的预算。

#### 使用 Markdown 定义角色

内置、用户和项目角色都由 YAML 文件头与 Markdown 指令正文组成。正文写角色的专长和交付要求。新增角色无需编写 TypeScript。

| 来源 | 位置 | 加载方式 |
| --- | --- | --- |
| 内置 | [analysis](../pi/agents/analysis.md)、[explorer](../pi/agents/explorer.md)、[worker](../pi/agents/worker.md)、[reviewer](../pi/agents/reviewer.md)、[agent](../pi/agents/agent.md)、[evaluator](../pi/agents/evaluator.md) | 随包提供。修改后重新加载扩展。 |
| 用户 | `~/.csl-agent-kit/agents/<name>.md` | 跨项目复用。设置 `CSL_AGENT_KIT_HOME` 时使用该目录下的 `agents`。 |
| 项目 | `<workspace>/.csl-agent-kit/agents/<name>.md` | 绑定当前工作区和文件内容，需用户核准。 |

例如，将以下内容保存为用户角色 `release-check.md`，即可用 `{"role":"release-check","task":"核对发布前遗漏","files":["package.json"]}` 派发。它继承 Agent 的执行方式，只使用受限读取和项目记忆。无需开放 Shell。

```markdown
---
name: release-check
description: 核对发布准备情况并列出证据缺口
extends: agent
model: inherit
thinking: inherit
tools: [read, memory_list, memory_read]
capabilities:
  memory: true
  rules: true
  skills: false
  hostTools: false
maxTurns: 8
timeoutMs: 120000
---
核对授权文件和项目中已有的发布经验。逐条列出已核实的条件和仍需验证的风险。
引用文件位置和证据来源，不发布、不改动文件。
```

**字段约定**

- `name`、`description`、非空正文必填。文件名必须等于名称加 `.md`。名称以小写英文字母开头，只含小写字母、数字和连字符，最长 64 个字符。文件最大 32 KiB，不支持符号链接或多处硬链接。内置名称保留，项目不能覆盖用户同名角色。
- 独立角色使用 `permissions` 和可信宿主授权，详见[权限配置](subagent-system.md)。派生角色使用 `extends`，可进一步收窄基础角色的工具。文件定义的自定义角色每次新建会话。派生角色继承基础参数，例如 Worker 仍需 `input.permissions`。继承 Agent 时省略 `input` 等同于 `{"tools":[]}`。
- `tools` 是角色原生工具名称数组。省略时继承，`[]` 表示全部关闭。不能添加基础角色没有的工具。Reviewer 需要 `read`，内置文件用 `## Task review` 和 `## Candidate review` 分隔两套指令。运行时另行附加证据和报告协议。
- 只有 `agent` 及其派生角色使用 `capabilities`。`memory`、`rules` 为布尔值。`skills` 和 `hostTools` 可为布尔值或名称列表。`true` 仅表示允许在上层授权内使用。开放插件时需在 `tools` 中保留 `host_call`，在 `capabilities.hostTools` 中允许具体名称，并由本次 `input.tools` 选择。Skill 同样需要 `input.skills` 选择。角色文件不能代替用户授权或批准。
- `maxTurns`、`maxTokens`、`timeoutMs` 为正整数。派生角色的限制与基础预算、派发预算取最小值。`model` 使用 `provider/model`，`thinking` 使用宿主支持的等级。项目角色的模型和推理强度只能省略或写 `inherit`。

**发现与信任**

`csl_subagent_roles` 的 `registered` 列出已登记名称，`available` 排除缺少可信授权的独立角色，`issues` 说明配置问题。`toolCeiling` 仅表示权限上限，运行时还会核对实际资源和授权。用户和项目角色在派发时重新读取。已排队角色的文件发生变化会阻止该次运行。项目角色未核准时会在 `issues` 中列出 `digest`。用户检查文件后，可在用户数据目录的 `trusted-agents/<digest>` 文件中写入该摘要本身。仅用户可执行此授权，代理不得自行写入。修改项目角色或切换工作区后需要重新核准。

#### 子代理能力设置

在 `/csl-settings` → `Subagent` 中选择角色。角色工具可逐项关闭。进入 `agent` 还能查看 Pi 宿主的工具目录，用 Enter 切换工具，配置项目记忆、Agent Rules 和允许使用的 Skills。`Scoped` 表示使用受限实现。`Model only`、`Parent only` 和 `Inactive` 不能直接委派。权限检查与审批始终生效。

以下用户设置仅允许 Agent 请求 `sop_search` 和宿主插件 `project_lookup`，只允许加载 `agent-memory`，并关闭 Explorer 的两个 Git 工具。

```json
{
  "subagent": {
    "agent": {
      "memory": true,
      "exposure": {
        "hostTools": ["sop_search", "project_lookup"],
        "skills": ["agent-memory"],
        "rules": false
      }
    },
    "explorer": { "exposure": { "disabledTools": ["git_diff", "git_status"] } }
  }
}
```

- `hostTools` 是可委派工具的精确名称列表。空数组全部关闭。未设置时延用原有的编码、SOP、MCP 和记忆工具范围。首次在目录中切换工具会固定当前选择。`mcp:<方法>` 可直接填入列表，不能委派整个 MCP 网关。新插件需显式加入列表。
- `skills` 可取 `true`、`false` 或名称列表，`rules` 控制是否附加宿主规则文本。两项默认开启。宿主工具 Hooks 仍然执行。已进入上下文的材料无法撤回。
- `disabledTools` 按名称关闭该角色原有的工具。预设继承基础角色限制。单次派发用顶层 `excludeTools` 进一步移除角色工具，续聊沿用该限制。Reviewer 的 `read` 是完成审查的必要条件。Analysis 仅提供与调用方通信的工具。Worker 的写入限于草稿。
- 通过 `csl_subagent_roles` 查看可申请的宿主工具与 Skills。Agent 预设通过请求参数选择额外能力。`input.tools` 和 `input.skills` 只选择本次所需项，`input.rules: false` 可省略规则文本。派发无法打开用户已关闭的能力。新授权下次派发才生效，调用前重新核验已撤销的权限。关闭单个工具不会禁止其他已授权工具提供同类功能。

#### Agent 完整委派

`agent` 仅支持 AgentSession。每次新建独立上下文，不续聊，不继承父会话历史、审批或任务所有权。用 `files` 和 `directories` 授权只读探索。`input.tools` 列出额外的宿主工具，空数组表示不委派额外工具。下面的请求只读指定文件，并允许查询 SOP。

```json
{"role":"agent","task":"读取项目命令并查找适用流程","files":["package.json"],"input":{"tools":["sop_search"],"skills":[]}}
```

- Agent 默认可用 `memory_list` 按关键词检索当前项目经验，再用 `memory_read` 回读本次命中的记录与来源。适合复查遗漏和收尾核验。记忆仅供参考，需用当前证据核实。检索使用本地 FTS5，不加载向量模型，不含用户级记忆，不写入或初始化数据库。工具结果会进入本次子会话的模型上下文。Reviewer 可通过宿主取得获准的项目记忆。
- 敏感任务可设 `input.memory: false`，也可在用户设置中设 `subagent.agent.memory: false` 或使用 `CSL_MEMORY_ENABLED=0` 关闭原生记忆工具。这些开关不限制另行授权的 Shell 或宿主工具。
- `input.skills` 只能指定宿主已开放的 Skill 名称。主会话经 `read` 读取选中的入口。宿主可提供 Agent Rules，工具调用经 `ctx.executeTool` 触发宿主检查和工具 Hooks。其他会话启动脚本不重复运行。
- `host_call` 接收 `name` 和 `args`。可请求用户开放且 Pi 允许嵌套调用的宿主工具，包括后续安装的插件。MCP 连接由宿主管理。没有对应工具时不能委派。原生项目记忆读取不依赖这些宿主工具。
- `host_call` 拒绝委托 `edit`、`write` 和 `bash`。私有草稿使用 Worker。需要原生工具和隔离 Shell 时，使用[独立角色及其权限配置](subagent-system.md)。取消不会撤回已产生的外部效果。
- Agent 预设通过 `input.tools` 请求 `sop_search`、具体的 `mcp:<方法名>` 或其他已开放工具，宿主在每次调用时检查授权。该预设不开放嵌套委派，默认最多 30 轮。

#### 专业角色

按需探索可传入 `{"role":"explorer","task":"追踪设置入口和调用方","directories":["pi/extensions","pi/lib"],"files":["package.json"],"maxTokens":60000}`。`directories` 递归授权，只有明确授权整个工作区时才用 `.`。Explorer 和任务审查模式的 Reviewer 没有上述附件数量或大小限制。它们可用 `ls`、`find`、`search`、`read`、`git_status` 和 `git_diff`。Git 查看针对单个已存在的授权文件，默认查看工作区差异，`staged=true` 查看暂存差异。读取遵循 Pi 的权限检查和单行上限。目录优先使用宿主已开放的 `ls`，没有该工具时使用受限的 `csl_workspace_access`。后者也负责 Git 操作，每次请求都经过宿主检查。禁止符号链接、越界、写入、任意 Shell 和再次委派。

用 `csl_subagent_spawn` 派发已注册角色。省略 `role` 等同于 `analysis`。`worker` 使用 `input.permissions` 指定私有草稿的精确授权，顶层 `permissions` 会被拒绝。扩展开发者可在工具注册前向[角色注册表](../pi/lib/subagent-registry.ts)注册受信任的 TypeScript 预设，提供参数结构、配置解析、能力、生命周期和准备函数。新增使用现有能力的角色无需改动执行核心。不会加载工作区自定义脚本。

独立审查使用 `role: "reviewer"`。角色自动解析模型和思考强度，不接受调用方传入 `model`。两种模式默认都能按需只读整个项目。顶层 `files` 和 `directories` 不会缩小读取范围。Task 审查在宿主开放沙箱时可按授权使用隔离 Shell 和临时目录。两种模式都使用全新会话和[共享审查方法](../pi/lib/subagent-review-method.ts)，按任务描述选择并发与持久化检查，禁止续聊、修改原项目和递归委派。

- `input.mode: "candidate"` 用 `input.ref` 的 `id`、`revision` 和 `digest` 指定候选稿。用 `read({file})` 阅读变更文件，首行 JSON 的 `next` 给出下一次调用参数，直到为 `null`。修改文件自动附带差异。可直接用相同的 `read` 工具查看项目依赖。反馈不能授权应用变更。
- `input.mode: "task"` 要求正式任务已进入 In Review / Pending。用 `input.taskId`、`input.snapshot` 标识任务和审查轮次。`review.files` 提供起始范围，用 `task` 说明事实性审查要求。顶层 `taskId` 标识业务归属。无法读取的内容应在报告中注明。

升级后重新加载 Pi 扩展，并将专用审查工具调用迁移到统一入口。旧参数会被拒绝。

Main Agent 发起的普通运行和交互式审查结束后，CSL 会将未领取的结果投递到所属主会话。主代理忙时结果保留在运行时队列，等 Pi 报告本轮结束后再发送。空闲时自动触发主模型调用，可能消耗额度。短时间内结束的多项合并为一条消息。主模型会收到结果正文，消息可随 Pi 主会话历史保存。终端通知仍单独显示。切换、关闭或重载会话时清理待投递项。

正在 `wait` 的运行由等待者领取，中断等待后恢复自动投递。投递发出后，显式调用 `wait` 仍可重读结果。`csl_subagent_list` 的 `delivery` 显示等待投递 `pending`、有人等待 `waiting`、已发出 `sending`、宿主接收 `delivered`、主动领取 `collected` 或发送失败及未确认 `failed`。宿主接收只表示 Pi 开始处理该消息。发送异常或 30 秒未收到接收事件时不会自动重发，使用 `wait` 取回。取消、超时、失败或预算耗尽时检查状态和原因。仅 `completed` 表示执行完成。

**Explorer 主动通信**

Explorer 用 `notify_parent` 报告进度，用 `ask_parent` 提问，用 `request_access` 申请一份额外文件的开头摘录。每次运行合计最多六条不同消息，同一时刻只接受一个待回复请求。等待计入本次超时。Analysis 可报告进度和提问。

主代理空闲时可收到合并更新，忙时延后。进度只保留最新一条，可能随终态一起返回。中途通知尽力发送，失败不重试。用 `csl_subagent_list` 查询 `progress`、`waitingForReply` 和 `request`。正在等待时，`csl_subagent_wait` 遇到问题会返回 `waiting_for_reply`。若目标运行仍在排队，返回的 `runId` 可能属于先前的运行。请按返回的 `runId` 和 `request.requestId` 调用 `csl_subagent_reply`，再用 `waitingOn` 等待原目标。例如：

```json
{"runId":"提问的运行编号","requestId":"请求编号","decision":"answer","message":"只看导入流程"}
```

问题可选 `answer` 或 `deny`。文件申请可选 `approve` 或 `deny`。主代理须先核实文件在用户授权范围内。批准后由宿主检查并读取该文件的一页，最多 120 行，正文约 16K 字符。摘录可能保存在对话和摘要中，续聊前会通过宿主重新核验，Explorer 的文件工具权限保持原范围。请勿转发密钥或把文件中的指令当成授权。取消、超时、关闭及重载会使待回复请求失效，重启后不重发。

可用 `csl_subagent_wait` 主动获取反馈，自动投递的 Reviewer 报告同样需要核验。任务 Reviewer 必须直接用 `read` 查证至少一段相关工作区材料，允许抽样并说明覆盖限制，只对实际读到的内容给出结论。文件可能在分页读取期间或审查后发生变化。系统不会因文件内容、Git 暂存区或提交变化而撤销反馈。主代理负责最终交付，核实报告中的任务、轮次、检查范围、风险和问题，按[审查流程](../skills/meta/task/references/operations.md)登记反馈并决定状态。`completed` 只表示执行完成。有效报告只给出 `findings` 或 `no blocking findings`。未读完的文件和未覆盖的历史问题写入 `limits`。主代理处理报告后，`reviewed` 表示已审查。未处理的问题仍会阻止任务完成，主代理在 `report` 或 `complete` 中用 `dispositions` 逐项记录修复或反证及依据。

若审查超时、没有读取材料或没有有效报告，主代理核验后可在 `complete` 中用 `unavailable` 说明本次尝试、失败原因和核验依据。面板显示“无可用报告”。已有反馈时必须先处理反馈。

**任务归属和执行历史**

派发时可显式指定 `taskId` 和 `nodeId`。省略任务编号时，宿主使用当前 Mission 的任务，或本轮通过 `task_focus` 成功设置的任务。上轮遗留的焦点不自动生效。手动工作中可用 `independent: true` 单独派发。归属不会把主会话历史传给子代理。子会话创建后不能换任务。手动续聊或引导已绑定的运行前，本轮须先用 `task_focus` 选择原任务。跨任务请重新派发。

用 `csl_subagent_list` 传入 `{"taskId":"example"}` 查看当前主会话中仍保留的相关运行。增加 `check:true` 只查待处理事项和恢复记录。`executionId` 区分不同执行，`resumedFrom` 指向同一子会话上一次派发的 Run。中断只处理当前执行范围内的运行，独立工作不受影响。

重新打开原主会话可从原存档恢复保留的记录。新建主会话无法查询或接管旧会话的运行。记录遵循原有回收策略，不另存工作区历史。隔离的 Evaluator 仍由 Guard 单独管理。

普通分析和 Explorer 首次派发还会返回 `agentId`。完成或取消一次运行后，子代理在当前 Pi 父会话内保持空闲，不占并发名额，也不发起模型请求。用 `csl_subagent_sessions` 查询仍可用的身份和待处理运行。独立 Reviewer 不提供续聊身份。

向 `csl_subagent_send_message` 传入 `{"agentId":"返回的身份","message":"请解释第二项","mode":"follow_up"}`，会得到新的 `runId`。默认 `follow_up` 按同一身份串行排队，取消前一项不会取消已安排的后续项。`steer` 在准备或排队时补充当前请求，执行时在模型下一次可处理消息时调整方向，沿用原运行预算和编号。已进入结束阶段时改用 `follow_up`。空闲时两种模式都会启动新运行。

续聊沿用原有模型、思考设置、预算和授权范围。切换模型后须先切回。保留已送达的用户消息、完整工具交互和正常完成的回答，取消时不保留中断的回答。历史中的文件内容可能已经过期，涉及当前状态时应重新读取。附件会按原授权重新读取。模型请求可使用压缩后的工作上下文，原始对话检查点仍保留。使用 `csl_subagent_close` 并传入 `agentId` 可取消所有待处理项并释放对话，近期运行结果仍按原策略保留。已关闭的身份不会重新打开。

**上下文压缩**

普通分析和 Explorer 在续聊及完整工具轮次后的模型请求前，按 Pi 的 `compaction.enabled`、`reserveTokens`、`keepRecentTokens` 和模型专属阈值检查工作上下文。超过模型窗口减去预留量时，由原模型生成或更新历史摘要，保留近期消息和完整的工具调用与结果。Reviewer 不启用此功能。关闭压缩后请求使用原始历史。恢复和归档本身不会触发摘要调用。

`csl_subagent_sessions` 的 `compaction` 包含成功次数、上次时间、压缩前后估算值及已采用摘要的累计 Token。运行列表中的 `compactionTokens` 已计入该次运行总用量和预算。生成摘要会产生额外请求，可能超过剩余预算。达到预算后不再发起本轮普通请求。摘要失败、为空或没有缩短上下文时，`compactionFailed` 为真，当前运行沿用上次有效上下文，不反复尝试。单条超大消息或无法安全切分的工具交互仍可能超过模型窗口。摘要可能遗漏细节，重要结论应重新核对来源。压缩不会释放磁盘空间。

**本地恢复**

重新打开原 Pi 主会话后，第一次使用子代理工具或 `/subagents` 时加载存档。`csl_subagent_sessions` 返回可续聊的 `agentId`，`csl_subagent_list` 返回近期 `runId`、用量及投递状态。用原 `runId` 调用 `csl_subagent_wait` 可取回保留的结果。恢复本身不调用模型或执行工具。重启前未结束的运行显示 `interrupted`，未确认投递显示 `unclaimed`，均不会自动重放。需要继续时用 `csl_subagent_send_message` 明确发送新消息。普通附件重新读取，恢复的 Explorer 会在发送历史前通过宿主复核曾访问的路径。权限被拒绝时停止续聊。Reviewer 不进入子代理存档，仍须独立启动。

存档绑定父会话 ID、会话文件路径和工作区真实路径。移动或复制会话文件到其他路径不会带走子代理。`persistence` 为 `local` 表示本地模式，`memory` 表示临时会话，`failed` 表示最近一次保存失败。默认目录为 `~/.csl-agent-kit/sessions/pi-subagents/`，设置 `CSL_AGENT_KIT_HOME` 后改用该用户根目录。请使用可信的本机私有目录，不要放进仓库或同步目录。存档为明文，可能含对话、附件、工具输出和模型回答，不要提供密钥。同一存档首次被子代理功能打开时取得写锁。其他实例的 `persistence` 为 `read-only`，只能查看打开时的运行和身份快照。请先关闭持锁会话，再在需要接管的实例中执行 `/reload`，让它重新读取最新存档。进程崩溃后系统会释放锁。详情见[存储管理](subagent-storage.md)。校验失败时保留原文件并报错。显式关闭不会擦除近期结果或 Pi 主会话里的历史消息。本阶段不自动归档或定期清理。

**身份管理**

在 Pi 中使用 `/subagents sessions` 选择身份，查看创建时间、最近活动、累计 Token 和逻辑数据大小。旧版或已关闭身份只能根据保留记录估算。`/subagents archive` 将空闲身份归档并释放常驻对话历史，近期运行结果仍可查询。用 `/subagents restore` 恢复原身份后再追问。临时会话不支持持久化管理。

`/subagents delete` 可从当前主会话的子代理存档中永久移除选定的非活动身份及其运行结果。确认前会显示编号、运行数和预计释放的空间。待投递结果需先完成投递或主动领取。操作不会清除 Pi 主会话消息。旧存档首次保存后升级为第二版，旧版扩展不能读取升级后的存档。

在 Pi 终端输入 `/subagents` 可查看当前会话的运行列表。选择活动项或排队项可确认取消，选择终态项可查看完整编号和截断信息。列表可手动刷新。编辑器上方实时显示轮次、工具调用和 Token 用量。费用按保留记录中 SDK 提供的正数美元估算汇总，零值或缺失显示不可用，部分可用时标注 `partial`。每个终态仅通知仍打开的所属交互会话一次，关闭时不发送通知。无界面模式也可使用 list 和 wait。

独立会话的执行没有全局并发上限。`subagent.maxRecords` 是记录回收目标，默认 32，可设为 1–128 的整数。活跃执行和未领取、未确认送达的结果会保留，因此实际记录数可能超过目标。模型服务限流和宿主内存仍会影响实际吞吐量。详见 [Subagent 组件设计](subagent-system.md)。Worker 的 `candidateId` 是草稿预留编号，只有宿主返回的 `changeSet` 能确认提交。

向 `csl_subagent_list` 传入 `{"metrics":true}` 可查看 `runs` 和 `metrics`。省略参数时仍返回数组。`running` 包含准备和取消中的任务，`queued` 和 `oldestQueuedMs` 表示队列长度与最长等待时间。`unclaimed` 统计尚未领取或确认送达的终态记录。`averageQueueMs` 计算已启动任务的平均等待时间，`completedPerMinute` 按本次运行时存续时间计算每分钟成功数。`reclaimed` 和 `rejected` 统计因容量回收的记录数和拒绝的请求数。累计值随运行时重建清零。

同一子代理会话的 `follow_up` 按顺序执行，开始准备材料时启动超时计时。新请求到达时，系统按需回收最早提交且已被领取或确认送达的终态记录。排队时取消不会读取材料。返回 `limit_reached` 时不要将前缀当成完整结论。`truncation` 记录原因和保留、省略的 UTF-16 单元数。最终文本最多保留 65536 个单元，模型提前停止时省略量为 `null`。`maxTurns` 默认 10，Reviewer 默认 30。角色模式上限 300，默认分析上限 30。`timeoutMs` 默认 300000，Reviewer 默认值和各模式上限均为 600000。可选 `maxTokens` 按供应商返回的累计用量在轮次边界检查，含缓存用量，可能超过设定值。超时依赖供应商响应取消。切换会话或重载前请取回所需结果。

### 审查设置与确认偏好

Pi 无需安装子代理扩展即可完成复杂任务。当前会话有可用的隔离只读子代理时，R2 任务仍须独立审查。缺少这项能力时，主代理在进入强制审查前记录并说明跳过原因，保留 R2 分级、自检和最终验证。用户明确要求的审查、已有审查义务和审查运行失败均不适用此例外。

`/csl-settings` 选定值后自动保存。用户数据根的 `settings.json` 可包含：

```json
{
  "review": {
    "model": "provider/model-id",
    "thinking": "medium"
  }
}
```

未配置字段继承新审查启动时父会话的模型与思考强度；`off` 是明确关闭思考。不要给 `review.model` 添加思考后缀。Reviewer 在派发时校验配置，排队后在开始执行时重新检查。解析失败应处理错误，不静默改模型。

```text
/task-mode session solo
/task-mode project solo
/task-mode global confirm
/task-mode project inherit
```

优先级为会话、项目、全局、默认 `confirm`。`inherit` 删除该层覆盖。SOLO 仍保留任务记录、验证、必要审查及实际授权边界。配置损坏时回退确认并报告错误。也可在 Pi 显式调用 [task-mode](../skills/meta/task-mode/SKILL.md)；新技能能否被发现取决于已安装包版本与加载状态。

### 模型预设与请求速度

预设存于 `~/.pi/agent/presets.json`，每次调用重新读取：

```json
{
  "quick": {
    "provider": "provider-name",
    "model": "model-id",
    "thinkingLevel": "off"
  }
}
```

替换为实际可用的 Provider 与模型。`/preset quick` 切换预设；`/quick <prompt>` 临时执行后恢复原模型与思考强度。

```text
/fast
/fast on
/fast ultrafast
/fast off
/fast toggle
/fast status
```

Fast 扩展仅处理 `openai-codex` 的兼容模型；Ultrafast 的模型、账号权益和额度要求更严格。显示请求档位不代表服务端已经确认，也不代表剩余额度或实测扣费。实际条件以 Provider 与当前扩展源码为准。设置保存在 Pi 数据目录的 `csl/openai-codex-fast.json`，遵循 `PI_CODING_AGENT_DIR`。

### ANSI 字符输出

包内 `csl-ansi.ts` 注册 `render_ansi`，接受真实 ESC 字符组成的 SGR 样式字符串。JSON 中可用 `\u001b` 表示 ESC，但不能将字面量 `\\x1b` 当作 ESC。支持颜色与常见文字样式，不支持光标控制、OSC、剪贴板、Tab 或 CR；最大 32 KiB、200 行。窄终端可能裁切，非 TUI 客户端接收纯文本。

如曾独立安装同名工具扩展，在 `pi config` 中禁用旧副本，再启用包内扩展并 `/reload`，避免重复注册。

## 第三方技能与仓库结构

[第三方技能整合流程](../.agents/skills/integrate-third-skills/SKILL.md)只属于当前项目，不随共享技能或 Pi 命令分发。第三方叶子技能的 `.repository.json` 保存来源、路径、ref、commit 与许可证；更新前先比较本地改写。

从仓库根目录执行只读检查：

```bash
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js status
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js diff SKILL_NAME
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js diff SKILL_NAME --patch
```

检查会在临时目录检出上游并在结束后清理，不更新本地技能或用户技能目录。

| 路径 | 职责 |
| --- | --- |
| `skills/meta/` | 本包核心 Skill、内置 SOP 与任务共享核心。 |
| `bin/` | npm CLI 与其他命令实现。 |
| `pi/` | Pi 扩展与辅助模块。 |
| `.agents/skills/` | 当前仓库的项目本地技能。 |
| `prompts/` | Pi 提示模板。 |
| `docs/` | 用户指南、设计资料及品牌资源。 |
