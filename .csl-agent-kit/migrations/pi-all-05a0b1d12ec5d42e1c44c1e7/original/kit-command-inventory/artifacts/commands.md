# CSL Agent Kit 命令清单与删减建议

基线为本地 `@ssbun/csl-agent-kit` 5.2.0，HEAD `9a18a931` 加当前未提交改动，含新的原子完成流程。范围为包提供的终端命令、Pi 用户入口和主 Agent 工具，附旧脚本、实验与仓库维护命令。排除宿主自带命令、外部插件、模型内部的局部工具、普通库函数和测试夹具。

**状态读法**　现行表示有注册和处理路径，隐藏表示可调用但常规帮助未列，兼容表示为旧工作流保留，条件表示依赖会话、环境、模式或配置。状态依据源码和有限的只读调用，不代表所有命令已在当前机器执行成功。建议不要求保留旧名、转发或旧参数。删除建议不等于已经删除。

**优先顺序**　先删无效参数和重复入口，再迁移仍有调用者的能力，最后将旧存储和开发工具移出发行包。删除命令不包含删除用户数据。若连旧记录也不再支持，应明确新存储版本和错误提示，避免在写入时才发现日志不可读。

## 1. 终端入口

唯一 npm 可执行名为 `csl-agent-kit`。以下各节省略该前缀。没有独立的 `csl`、`task` 或 `guard` 顶层路由。

|命令或参数|用途与状态|建议|
|---|---|---|
|无参数、`--help`、`-h`|显示版本、npm 最新版和帮助。根层所有未匹配输入都走此路径并返回 0|保留显式帮助，删除未知命令成功回退，拼写错误应返回非零|
|`--version`、`-v`（根层）|没有专用版本处理，当前同样落入帮助|补一个只读本地版本入口，避免联网|
|`install`|现行。调用 Pi 安装包、准备本地模型和启动器|保留|
|`install --help`、`-h`、`--dry-run`、`--json`、`--color`、`--no-color`|现行。帮助、预览、机器输出和颜色控制。根帮助也解析颜色|保留|
|`install --all`、`all`、`--yes`、`-y`、`--verbose`、`-v`|兼容。解析时直接跳过，没有对应行为|**删除**。同步修改 npm 的 `check`、`check:cli` 及外部示例|
|`install pi`、`--target pi`、`--targets pi`、`--target=pi`|兼容。只接受 Pi，未改变安装目标|**删除**，只保留 `install`|
|`tasks`、`proposals`、`memory`|现行。任务、提案、记忆，均有 `--help`|保留|
|`agent-hooks`|隐藏。根帮助漏列。`agent-hooks help` 有效，实测 `agent-hooks --help` 报未知命令|保留，补根帮助并统一帮助参数|

## 2. 任务和提案

`tasks --workspace <目录> <动作> task <id> [JSON 文件或 -]`。`-` 表示标准输入。生命周期写入使用当前 `expected`，进度另有独立序列。表中同组命令按顺序解释。

|动作|用途|状态与建议|
|---|---|---|
|`init`、`recover`|初始化结构化存储、恢复中断的提交|现行，保留。恢复当前事务与兼容旧版本是两回事|
|`list task`、`list task --proposal <id>`|列任务、按归属提案筛选|现行，保留|
|`show task`、`context task`、`record task`、`history task`|原始元数据、当前计划与就绪状态、含历史计划和审查的完整记录、校验后的事件流|现行。保留后三者，`show` 可并入 `context --raw`，优先级低|
|`create`、`revise`、`describe`|创建任务、替换计划或目标、维护背景与交付物|现行，保留。修订会重置验收，描述更新的影响不同|
|`start`、`pause`、`block`、`cancel`|启动或恢复、暂停、阻塞、取消|现行，保留。没有单独 `tasks resume task`|
|`reopen`、`reset`|重开终态任务、重置未完成任务|现行，保留。目标修复依赖 `reopen`|
|`node`、`progress`、`progress-history`|切换步骤状态、报告累计进度、分页查询进度|现行，保留。`checkpoint` 不再是当前写命令|
|`note`、`link`、`integrate`|记录说明或决策、关联外部执行、记录子任务集成证据|现行，保留。`link` 不负责创建父子关系|
|`assign`、`unassign`|绑定或解除提案归属|现行，保留。附带归属修订号校验|
|`result`|逐目标保存验收证据和登记文件身份|现行，保留|
|`require-review`、`assess`|提前锁定审查义务、提交是否需要审查的判定和快照|现行，保留。面板隐藏评估不等于取消判定|
|`report`|主 Agent 处理宿主已登记的反馈，指定 `affectedTargetIds` 可限制重新验收范围|现行，保留|
|`verify`|兼容。单独记录最终验证。帮助隐藏，但 CLI 仍接受|**删除写入口**。迁移旧调用、用例和事件读取策略。保留 `complete` 内的校验与验证结果供 Guard 消费|
|`complete`|检查步骤、目标、集成、版本、审查和文件身份，同一次提交写入验证与完成状态|现行，保留为唯一完成入口|
|`feedback`|内部存储操作，由宿主注册独立反馈，公开解析器不放行|保持内部，不能让主 Agent 自行伪造审查|
|`list task <topic-id>`、`list topic`、`show topic`、`context topic`、`history topic`、`adopt task`|旧主题筛选、列表、元数据、详情、历史和重新采纳。部分隐藏|**移除旧主题入口**，转用提案。先处理仍读取 `topicCurrent` 的约束及旧绑定|
|`list proposal [tag,tag]`、`show proposal`、`context proposal`、`history proposal`、`create proposal`、`revise proposal`|通过 `tasks` 访问提案，与独立 `proposals` 重叠|**合并到 `proposals`**。其中五个动作由 `runProposals` 回调 `runCli`，先抽公共处理函数，不能直接删解析分支|
|`migrate scan`、`migrate preview`|旧 Markdown 导入预览，二者走同一分支|**删除 `scan`**，其余迁出主 CLI|
|`migrate apply`、`status`、`resume`、`verify`、`rollback`|执行导入、查状态、续跑、核验、回滚|迁移专用，**移出常规发行入口**。此处 `verify` 与 `verify task` 无关|

`proposals [--workspace <目录>]` 默认当前工作目录。

|动作|用途|状态与建议|
|---|---|---|
|`list`、`search <文本>`|浏览、全文条件搜索，支持重复 `--tag`、`--status`、`--active`|现行，保留|
|`tags`|统计标签和数量|现行，保留|
|`show <id> [--version n]`、`context <id>`、`history <id>`|读取指定版本、读取关联任务、读取事件历史|现行，保留|
|`create`、`revise`|创建、修订提案|现行，保留|
|`migrate-topics preview`、`apply`、`verify`|预览旧主题转换、按预览摘要执行、核验转换|**移出主 CLI**，与旧主题读取策略共同处理|

## 3. 记忆与 Hooks

`memory` 支持 `--input-file <文件或 ->`、`--workspace`、`--scope`、`--project`、`--query`、`--id`、`--name`、`--search`、`--dry-run`、`--json`。各操作另有输入约束，管理命令主要使用位置参数。

|动作|用途|状态与建议|
|---|---|---|
|`help`、`init`|显示帮助、初始化项目记忆身份|现行，保留|
|`plan`、`propose`|生成检索计划、生成候选写入或纠正方案|现行，保留。候选不等于已写入|
|`remember`、`retrieve`、`get`|写入、按查询召回、按 ID 查询|现行，保留。搜索可选 `fts5/vector/hybrid/rerank`|
|`revise`、`update`|共享修订逻辑，`update` 另支持关系和知识身份处理|现行，**建议统一为一个修订入口**。先处理 `knowledge.propose` 当前生成的 `revise` 及两者语义差异|
|`forget`、`feedback`|撤回或清除记忆，记录有效、过时或错误反馈|现行，保留|
|`entity`|以 `alias` 或 `rename` 管理有证据的实体名称|现行，保留|
|`inspect`、`maintenance`|检查状态、质量与来源，执行全范围 `rebuild` 或 `compact`|现行，保留预览和范围约束|
|`sync`、`reindex`|同步派生数据、强制重建索引|现行，共享实现，可将后者合并成 `sync --rebuild`，该参数目前不存在|
|`embedding status`|查看本地嵌入服务状态|条件，保留|
|`model show`、`set`、`reset`|查看、设置、恢复记忆形成模型|现行，保留|
|`agent status`、`enable`、`disable`|查看并启停项目记忆形成服务|条件，保留|
|`agent show`、`retry`、`approve`、`reject`|查看作业、重试、批准或拒绝候选|条件，保留。前两项按作业 ID，后两项按提案摘要|

`agent-hooks` 的 `help` 说明选项。`list` 列规则，`show` 读指定规则，`create` 创建，`update` 修改或以 `--from` 修复，`enable` 启用，`disable` 停用，`delete` 删除。**均保留**。`--scope` 区分 all/global/inner/project，`--shared` 控制项目共享，`--event`、`--action`、`--when-json` 控制触发，`--body`、`--body-file`、`--script`、`--timeout` 控制执行，`--description`、`--clear-description` 管理说明，另有 `--workspace` 和 `--json`。`--clear-when`、`--clear-timeout`、`--clear-script` 可在更新时移除相应字段，帮助未列。`--host pi` 仅接受单一宿主，建议删除。内置规则只读。

## 4. Pi 用户命令

### 17 个固定注册名

|命令|作用与状态|建议|
|---|---|---|
|`/tasks`|任务浏览器。`memory`、`sops`、`artifacts [query]`、`proposals [tag,tag]` 打开对应视图|保留为工作区主入口|
|`/proposals [tag,tag]`|打开提案页或输出列表|**移除快捷入口**，用 `/tasks proposals`，终端 `proposals` 保留|
|`/memory-review`、`/sops`|TUI 打开记忆、SOP 页|**移除**，用 `/tasks memory`、`/tasks sops`|
|`/task-focus [id或clear]`|查看、设置、清除会话焦点|保留，用户手动操作与 Agent 工具分开|
|`/task-mode [show]`、`/task-mode <session或project或global> <confirm或solo或inherit>`|直接读写确认偏好|保留，避免配置动作额外调用模型|
|`/csl-settings`|交互式统一设置|保留|
|`/workspace-activity`|查看当前任务和子代理活动|保留，提供键盘入口|
|`/guard [pause或resume或stop或restart] [id]`|打开监督面板，暂停、继续、停止或重启监督|保留。`open`、`inspect`、`list` 都进入同一面板，建议只留 `open` 和无参数形式|
|`/subagents [sessions或archive或restore或delete]`|查看运行，列会话、归档、恢复、删除|保留。管理动作受会话和 UI 条件限制|
|`/subagent-storage [policy <天数>或cleanup]`|查看持久化记录、设保留期、预览清理|建议合入 `/subagents storage`，该入口尚未实现|
|`/title [文本]`|按输入或最近请求刷新终端标签标题|保留|
|`/preset [list或名称]`|读取配置并切换模型及思考级别|条件，保留|
|`/quick <请求>`|使用 quick 预设执行一次后恢复原模型|条件，保留。与持续切换不同|
|`/fast [on或ultrafast或off或toggle或status]`|设置受支持的 Codex 模型速度。Pi 启动参数还有 `--fast`、`--ultrafast`|条件，建议移到可选提供商扩展|
|`/guard-preview [working或runtime]`|展示模拟 Guard，两个参数走相同预览|**移出生产注册**，删除同义参数|
|`/workspace-preview [workflow或complex或workers或integrating或attention]`|任务、工作区、子代理演示|**移出生产注册**，留开发预览|

### 14 个动态技能别名及 15 个原生技能入口

扩展扫描 `skills` 并注册短名，实测发现以下 14 个。包清单还声明了 `/skill:<名称>` 对应的 15 个技能，含 `task-mode`。短名 `/task-mode` 由设置扩展接管。以下建议区分关闭入口与移除底层能力。

|短名|作用及状态|建议|
|---|---|---|
|`/task`|统一结构化任务执行、规划、图和审查|保留主入口|
|`/task-grill`|逐项访谈、澄清决策|保留，依赖统一任务记录|
|`/task-execute`、`/task-plan`、`/task-queue`|旧执行、规划、队列工作流，仍可被显式选中|**移除短名和旧技能分发**，以 `/task` 执行、规划或建立依赖图|
|`/task-topic`|旧长期主题流程|**移除**，转向提案及标签|
|`/task-review`|独立反馈及旧 R2 工作流|**移除旧公开路由**。先迁走 `review_workflow.md` 固定提示词，保留 Reviewer 角色、只读限制与报告校验|
|`/agent-guard`|用自然语言部署和调整 Guard|保留，`/guard` 只覆盖查看和部分控制|
|`/agent-hooks`、`/agent-rules`、`/agent-sops`|管理条件规则、常驻规则、标准作业流程|保留能力，短名可按需精简。`/sops` 仅浏览|
|`/agent-memory`|通过模型检索和维护记忆|保留|
|`/agent-migration`|旧布局迁移、盘点和恢复|迁出常规分发，按需使用一次性工具|
|`/archive`|锁定当前会话分支，原文存档指定范围|保留。短命令会附带宿主来源边界|
|仅 `/skill:task-mode`|通过技能解读确认模式需求|可移除重复的手动配置路径，保留自然语言路由所需说明|

另有 1 个提示模板 `/yx-approve-all`，要求外部 `yunxiao` 技能生成最近两个自然日的审批计划并等待确认。本包没有声明该依赖。**建议从通用发行包移除**，放入团队私有配置。没有发起任何审批。

## 5. 主 Agent 工具与内部入口

工具通过宿主调用，不能在终端或聊天框中直接当作斜杠命令执行。以下均有注册点，具体可用性受会话、权限和角色限制。

|工具|作用|建议|
|---|---|---|
|`task_focus`、`sop_search`、`render_ansi`|任务定位和编号解析、搜索 SOP、渲染终端文本|保留|
|`guard_manage`|`resolve` 解析，`create` 创建，`list` 列表，`inspect` 详情，`open` 面板，`pause/resume/stop/restart` 生命周期，`delete` 删除，`schedule` 调度，`configure` 配置|保留，接口已有动作分派|
|`guard_record_progress`|记录本轮进度及阻塞|保留，不作为独立完成证明|
|`csl_subagent_roles`、`csl_subagent_spawn`|查看角色权限、启动角色|保留|
|`csl_subagent_list`、`csl_subagent_wait`、`csl_subagent_reconcile`|查运行与待处理事项、领取结果、确认已处理提醒|保留，查询和领取的副作用不同|
|`csl_subagent_send_message`、`csl_subagent_reply`|引导或续聊、回答具体请求及授权|保留，授权不能隐含在普通消息里|
|`csl_subagent_sessions`、`csl_subagent_close`、`csl_subagent_cancel`|列可恢复会话、关闭会话、取消单次运行|保留生命周期差异，可把会话列表并到 `list` 的独立视图|
|`csl_subagent_draft`、`csl_subagent_changes`|读活动草稿、查看及管理冻结候选，包括 reject/revise/discard|保留，草稿与提交物身份不同|
|`csl_subagent_merge`、`csl_subagent_apply`|合并成待批准候选、应用已授权版本及恢复|保留，不合并授权边界|
|`csl_subagent_revoke`、`csl_subagent_physical`|撤销 Worker 授权、经显式授权建立物理 worktree|前者保留，后者可改为按需加载|
|`csl_workspace_access`|内部单次目录或 Git 访问授权，codemode 暴露|保留内部专用，不公开|
|`read`、`write`、`edit`|文件保护扩展包装宿主工具，注册时 `defaultActive:false`|保留保护逻辑，不计作新增 CSL 命令|

## 6. 独立脚本、实验及开发命令

以下入口不在根 CLI 分派表内。不能把 `node …/csl-tasks.js` 的子命令写成 `csl-agent-kit tasks` 的子命令。

|入口|子命令及功能|状态与建议|
|---|---|---|
|`csl-tasks.js` 旧 Markdown 任务|`create` 建立，`list` 列表，`show` 详情，`find` 查找，`validate` 校验，`check` 检查，`sync` 同步，`status` 改状态，`cancel` 取消，`pause/suspend/stash` 暂停，`resume` 继续，`reopen` 重开，`link` 关联，`next` 下一项|旧独立脚本，**整组退出发行**。当前统一工作流禁止调用|
|同脚本验收和审查|`result` 结果，`snapshot` 快照，`check-evidence` 核验，`review-report` 报告，`assess-review` 分级，`review` 审查状态，`verify` 验证，`complete` 完成，`finalize` 快速收尾|**整组移除**。保留新版引用的共享证据库和协议|
|同脚本 `topic`|`list/show` 查询，`create/format` 新建和格式化，`update-spec/update-resources` 更新，`activate/archive/restore` 生命周期，`reference-task/unreference-task` 引用，`task` 读关联，`attach/detach/adopt/repair` 绑定维护，`check/rebuild-index` 校验索引|旧主题，**整组移出主包**|
|`task-mode.js show/set`|读取及设置确认偏好|技能辅助，可保留共享配置库，脚本可并入正式 CLI|
|`migrate-task-storage.js prepare/apply/rollback`|旧存储迁移准备、应用、回退|移出发行包|
|`archive-session.mjs list/show/save`|列消息、查看、保存准确范围|保留，供归档技能使用|
|`agent-hooks.js`、`validate-rules.js`|Hooks CLI 独立调用及规则校验|保留库和校验器，重复入口可取消|
|`read-agent-rules.js`、`read-csl-agent-kit-contract.js`、`match-sop-candidates.js`、`refresh-tab-title.js`|读取规则和合同、候选匹配、更新标题，含 `--worker` 和 `--self-test`|内部执行器，保留实际被 Hooks 调用的路径|
|`sop-candidates.js [--summaries]`、`sop-summaries.sh`|搜索候选和输出摘要|保留搜索实现，可合并摘要包装|
|`bin/commands/csl-agent-kit`、`bin/check-skill-tree.js`|启动主程序、校验技能树|内部，保留|
|`llama-install.js`、`llama-service.js`、`formation/worker.js`|本地模型准备、嵌入服务、记忆形成进程|内部，保留，不能当作重复用户命令删除|
|`temporal-cli.js`|`init` 初始化，`remember` 写记忆，`put` 写时间事实，`read` 读取|实验，建议移出 npm 发行范围|
|`temporal-form.js`|`enable/disable` 开关，`enqueue` 入队，`status/show` 查询，`approve/reject` 决策，`retry` 重试|实验，同上|
|`unified-cli.js`|`init` 初始化，`remember/put` 写入，`link` 关联，`index` 建索引，`retrieve` 检索|实验，同上|

仓库 `npm run` 维护脚本另计。`postinstall` 准备模型，`prepack` 检查技能树，`evals` 调评测入口，`test` 聚合非 Pi 套件，`test:all` 加 Pi，`test:evals/test:cli/test:agent-hooks/test:tasks/test:archive/test:pi` 分组运行，`check` 全量校验，`check:cli` 仅 CLI 校验。保留，移除已废弃的 `--yes` 调用并同步淘汰旧测试依赖。

`npm run evals --` 下，`check/validate` 校验技能和工作区，`unit` 运行单测，`contract/prepare/score` 生成契约、准备输入、评分，`tests list/run` 枚举与执行，`runner` 离线或在线运行，`analysis observations/recover/metrics/compare/trend/regressions/gate/preview/inject` 分析数据，`suite list/validate/contract/prepare` 管套件，`experiment prepare/score/compare` 管实验。均属开发命令，保留。未运行测试或在线评测。

## 7. 删除前必须一起修改的调用方

1. `bin/tasks/cli.js` 的 `runProposals` 转发和 `runCli` 的公开解析应分离。先让两个命令族共用业务函数，再删重复 CLI 语法。
2. `bin/tasks/files.js` 从 `lifecycle.actions` 生成历史事件白名单。移除 `verify` 时必须决定现存 `task.verify` 日志的处理方式。`task.checkpoint` 已只有读取兼容，不能当成当前写命令。若完全弃用旧格式，应在存储版本边界显式拒绝或离线转换。
3. `package.json` 的 `pi.skills` 与 `csl-skill-commands.ts` 的递归扫描相互独立。只删清单不会消除短名。`pi/lib/subagent-roles.ts` 依赖 `task-review/references/review_workflow.md`，新版 CLI 仍依赖 `task-core-lib` 中的 `workspace-evidence.js`。不能整目录删除共享依赖。
4. `pi.extensions` 加载整个目录。移走演示命令需要调整发行目录或注册条件。`prompts` 同样按目录加载。`bin/experimental` 也处于 `files` 的 `bin/` 范围内。仅移出三个实验脚本入口。`bin/memory/formation/agent.js` 和 `decisions.js` 在启用相应环境开关时会加载 `auto-facts` 和相关实现，不能直接排除整个目录。
5. 说明与代码一起收敛，更新帮助、技能、测试、安装脚本及多语言文档。不要用接受参数后静默忽略的方式保留旧协议。

## 核查依据

主要检查 `package.json`、`bin/csl-agent-kit.js`、`bin/tasks/{cli,store,lifecycle,files,migrate}.js`、`bin/memory/{cli,core,formation/control}.js`、`skills/meta/agent-hooks/scripts/lib/cli.js`、`pi/extensions`、`pi/lib/task-interaction.ts`、`pi/lib/subagent-roles.ts` 和技能脚本分派。实际调用根帮助、记忆帮助和 Hooks 帮助，并用只收集名称的注册器调用技能别名扩展。其他状态主要基于静态路由。未运行安装、迁移、审批、删除、测试套件或真实 Pi 交互。未统计使用频次，去留依据为职责重叠、当前调用关系和发行范围。
