# Alpha 全量更新审计：Task 两阶段分发

本文取代上一版方案中的兼容、迁移、Guard 接入与发布安排。审计对象为本地 `9a18a931` 加未提交工作区。只做静态追踪。审计期间 `single-mission-runtime` 正在推进，Guard 文件在变化。下文行号是观察定位，交接以符号和接口为准，不能视作最终构建结论。

## 新 Mission 交接补充

复核时新增 `pi/lib/guard-runtime.ts`，其中导入的 `guard-execution.ts` 在该观察点尚未落盘，扩展仍指向 EmbeddedGuard。新代码的 `prepare` 调用（102 行）应只预留 Loop Run。`gate`（116–117 行）和 `settled`（122–129 行）会读取 `taskSnapshot`，应在读取前区分尚未登记、已登记 pending、已启动。重启（18–19 行）、reconcile（61 行）与 resume（66 行）也要覆盖未登记分支，不要求缺失任务提供 taskVersion。只有确知尚未发生业务动作时才可重新分发，未知效果保留人工核对。Goal 创建（46–47 行）仍须检查已存在的聚焦任务。后续若实现已替换旧文件，按上述调用点复查，不重复开发旧入口。

## 一、优化顺序

| 优先级 | 失效场景 | 必须交付的结果 |
|---|---|---|
| P0-1 | Guard 入口仍按旧 API 调用新 Controller | 以单 Mission 为唯一基线，先收敛生产导入、工具参数和测试，再改分发，不修补旧 Controller |
| P0-2 | 用户还在修订目标，任务已创建 | 对齐先于首次登记。普通会话、Loop、子任务统一使用 Main Agent 提供的完整计划 |
| P0-3 | 空计划或空 tracking 被默认接受 | create、revise、读盘三处共享唯一严格契约，拒绝隐式默认 |
| P0-4 | 完成节点时拿不到已上报进度，或误读上次尝试 | 在持锁提交路径取当前 attempt 的进度，再执行完成校验 |
| P0-5 | 未登记被判异常、重复唤醒或重复领取 | 预留 Run，绑定唯一任务，按持久状态恢复，业务幂等独立验证 |
| P1 | 旧格式分支、误导性 UI、旧测试继续影响新行为 | 移除旧入口、旧读写和正向兼容夹具，同版切换所有消费者 |
| P2 | 模糊判断与性能退化 | 以行为评估和对照数据衡量规划质量、工具次数与延迟 |

## 二、从前案直接撤销的设计

- 不引入 `planContract:1` 分流，不保留“缺标记按旧规则”的宽松读取，不在首次 revise 时升级。不以 `steps:[]` 猜测旧用户意图。
- 不做双读双写、惰性迁移、旧任务续跑、旧版 UI、旧 Loop 适配器或写入降级。删除旧格式读取的正向验收项，改为拒绝并保持原件未变。保留同版任务暂停、重启、修订历史、事件日志和中断提交恢复。
- 建议采用单一新存储标识，例如 `task-storage/v3` 与 `task/v3`，旧标识直接拒绝。标识用于识别不兼容数据，不参与多版本路由。`store.js` 与 `model.js` 当前使用通用 `${kind}/v2`，按 kind 明确唯一标识，避免误改 Proposal。共享根标识变化会影响同根 Proposal、归属与跨任务引用，不能声称旧 Proposal 在新根仍可使用。
- 不另建独立 Planner、模板缓存、额外确认、Planning Status 或重复存储 `plan.mode`。优先减少契约自由度，保留现有 `steps` / `graph` 二选一。

## 三、按入口审计及处置

### P0-1 单 Mission 边界

`pi/extensions/csl-guard.ts` 在检查时导入 EmbeddedGuard。`pi/lib/embedded-guard.ts` 第 6–8 行和 `guard-loop.ts` 第 2 行仍导入 `reconcile`、`policy`、`initialControl` 等。`guard-controller.ts` 已导出 `config`、`createMission`、`Run`、`Identity`，无上述旧值导出。`tests/guard-controller.test.mjs` 第 180 行也仍有旧导入。若这一组合原样加载，命名导入无法解析。已确认另一个任务正在替换这些接口，勿在这里恢复旧导出。合入前重新扫描导入和执行隔离加载。

| 旧路径或概念 | 处置 | 必须保留或迁入的职责 |
|---|---|---|
| `embedded-guard.ts` 多行 rows、legacy IDs、embedded-v2、restore 特例、无 mode 路由 | 随单 Mission 改造移除；不要另写适配层 | 单会话所有权、停止请求、未知副作用、错误提示、重试上限 |
| `guard-loop.ts` 的 taskOnly 分叉、prepareLoop 中 create 空计划和立即 start、settleLoop 的 deliveredAt 加分 | 替换为新 Run 预留和 Task 结算；旧文件无调用者后才删 | 定时、错过轮次政策、同轮恢复、取消警告和有界无进展判定 |
| `embedded-guard.ts` 的 tool/match/minimum、reserved、delivery 文件、回执计数和迟到回执；扩展中的 reserve 和 deliveryId | 删除旧交付协议和专用监听分支 | 仍须识别未知写入，保留通用工具权限、阻断、事件关联及最小重试间隔等现行要求 |
| `csl-guard.ts` 工具描述、Guard Skill、预览、状态和测试中旧字段 | 统一 `instructions`、`runLimit`、`missionId/runId/attemptId`，拒绝旧字段；区分 Goal 与 Loop 必填项 | 以实际新 config 为准，检查 `guard-label.ts`、`guard-runtime-preview.ts`、`guard-status.ts`、`pi/GUARDS.md` 及宿主描述 |
| `guard-delivery.ts`、`guard-storage.ts` | 不能按文件名删 | 前者也供 Context Hooks 识别唤醒，后者的 MissionStore 保存会话锁、事件发布、评估与归档。`mission/1` 的 checkpoint 是新运行态，不是 Task 旧进度 |

### P0-2 对齐与正式分发

`skills/meta/task-core-lib/shared/protocols/task-target-alignment.md` 第 19 行要求先激活，后文有 after activation 条件。`skills/meta/task/SKILL.md` 第 11 行、`references/operations.md` 第 8–9 行、会话注入 Contract 的激活顺序与新决策冲突。统一修改协议、生成来源、实际注入文本、Task 与 Guard Skill、子任务示例和评估期望。仅改 CLI 会使 Agent 按旧提示反复提交非法输入。

1. 新请求允许最小只读定位，确认、修订和撤回期间不 init 新工作区、不 create/focus/start 新任务、不分配新编号。已有任务可只读解析编号。保留 SOLO、探索豁免、明确等待与授权边界。对齐结束后才准备、规划、登记。准备中扩大范围返回目标对齐。
2. Main Agent 自主制定计划。普通任务 `create → focus → start → 同步焦点`。创建成功后崩溃须复用同一已登记 ID。计划交付型任务只规划生成交付物的过程。既有任务 resume 读取有效计划，不能调用新建路径。
3. 父子图仍先登记完整的 pending 子任务，再登记父图。父登记失败时未归属子任务可能可单独启动，不能把“先子后父”当作运行时锁。若要求硬隔离，给子项写入不可变预期父 ID，`authorize` 在父图存在、归属匹配且 ready 前拒绝启动，加入冲突和孤儿重试测试。子任务独立验收与普通步骤区分。
4. CLI 能验证结构，不能证明对齐或辨别伪原子。会话行为以工具轨迹验证。如要求宿主硬拦截，准备期间只暴露受限读取与注册能力，通用 shell、脚本、写入工具及委托都要纳入权限边界，不能只靠命令关键词。

### P0-3 计划结构与生命周期

| 位置 | 删除或替换 | 保留 |
|---|---|---|
| `bin/tasks/store.js` 72–83、225–241、291–302 | 删除缺省补 `steps:[]`，create/revise 白名单接受 `atomicReason`，setPlan 替换时清理旧理由，detail 与历史快照带上理由 | 锁、expected、图摘要、旧修订归档、审查锁、活动节点禁止直接改计划 |
| `bin/tasks/model.js` 37–75、88–89、220–223 | 删除本地 tracking 可省略逻辑。顺序与图本地节点共用校验。读盘同时检查记录与 graph 文件，禁止 `graphHash` 搭配原子理由 | ID 唯一、依赖无环、单父归属、子引用只传 taskId、不重复 tracking |
| `bin/tasks/progress.js` 9–22、80，`store.js` 171，`lifecycle.js` 176，`files.js` 197 | 引入共享 `isTracked`，先严格验证 mode，再判断非 none。清除用对象真值代表追踪的判断 | `count`、`milestone`、`open` 现有命名，原有进度、时限和纠正字段 |
| `bin/tasks/lifecycle.js` 66–70、节点完成和 result | 空节点只在明确 atomic 时合法，节点完成时执行进度校验。未通过不落完成事件 | target evidence、child integration、review、用户 hold、重新验证和 Goal Repair |

唯一合法形态为 `steps:[]` 加非空 `atomicReason`，或非空 steps，或非空 graph。后两者禁止理由。每个本地节点必有 tracking，`none` 只接受 mode。严禁把旧夹具批量填充为 atomic 或 none 来绕过用例。

### P0-4 进度读写不对称

`store.js` 370–371 对外 context 在构造节点后调用 `latestProgress`，176 在上报前也会加载。普通 mutation 在 282 行建立内部 scope，316 行直接传给 `lifecycle.transition`，没有同样的补载。`files.js` 196–206 按 generation、planRevision 和 nodeId 取事件，未比较 attempt。`store.js` 174–175 还允许省略标识后自动采用当前值。由此产生两项风险：新增完成条件若直接读 node.progress 会误拒绝；暂停再启动后旧计数可能冒充本次结果。

- 在同一持锁写事务内，仅对准备完成的活动节点加载进度，按 `(taskId,planRevision,generation,nodeId,attempt)` 精确匹配。保留已完成节点的 attempt 或最终进度快照供 UI 展示，避免完成时状态替换后进度消失。暂停/恢复只从已核对的持久业务结果显式恢复，不直接沿用旧事件。
- 新协议中所有 progress 写入必须携带启动返回的三项版本标识。同步 CLI 帮助、脚本及示例。拒绝缺失、乱序和过期写入，保留 correction 序号。进度事件不增加生命周期 version，`seq` 独立递增。
- count 以最新有效总数为准，已知 100 不允许 37 完成；未知总量在收尾补总量。`version(total)` 当前要求正数，空集合只允许原本未知且证实零项的显式结论，不把 0 当作未知。milestone 必须覆盖全部 ID，open 允许零发现但需结论，none 只需结果。禁止计数自动完成节点或目标。重复位置去重由业务账本负责，CLI 仅凭整数无法证明唯一性。

### P0-5 新 Loop 闭环

以 `guard-controller.ts` 的 Mission、Run、Identity 和 `guard-storage.ts` 的事件为基础。Loop 持久化预留的 runId、taskId 与目标快照，唤醒同一个 Main Agent。未登记时不调用要求存在任务的 context/focus。注册操作复用标准 create，宿主绑定 session、mission、run、task 和目标，attempt 与 revision 用于拒绝迟到请求，不能把会变化的 attempt 当作跨重试任务主键。登记后 pending 只允许核对后 start，活动状态继续原 Task，关闭状态仅结算一次。Goal 继续绑定已有 Task，保留 Evaluator，不走新建流程。

只有明确预留且尚未发布记录才可接受缺文件。注册后崩溃以相同绑定回读，冲突、记录损坏、权限失败、已登记文件丢失均阻断。保存前后均注入失败，检查 Mission 事件与 Task 提交之间的断点。任务唯一不等于业务恰好执行一次，领取必须使用业务端幂等键或查询既有结果；无法判断时停止，不能重发。

无进展判断使用 Run 内各节点高水位和已完成集合，不按版本、事件次数或回执数。新增 milestone 看 ID 集合，回退再补不奖励，换轮清空。换计划须核对节点身份与既有成果。open 文本变化不直接证明业务进展。`guard-goal.ts` 的 progressSeq 和 progressAdvanced 服务验收时序，不能直接替代 Loop 高水位。

## 四、P1 删除清单与禁止误删项

| 类别 | 处理 |
|---|---|
| 前案兼容层 | 取消旧记录升级、双路径、兼容回滚及工具绑定 Loop 适配器。这些是未实施建议，不列作已存在的死代码 |
| 旧 Task checkpoint | `bin/tasks/checkpoint.js` 工作区已标 D。清理 `model.js` 的 checkpointGeneration/checkpoints、`files.js` 86、110–135 的 task.checkpoint 及专属校验。139、214 的 seq 回退仅在确认所有共享日志写端都写 seq 后移除。保留 task.progress、ownershipRevision、事务恢复和同版历史 |
| 历史 Markdown | `bin/tasks/migrate.js` 引入 `legacy.js`，`package.json` 已排除二者，`tests/task-storage-v2.test.js` 仍直接引用。去掉仓库内旧导入测试与对应脚本后删除二者及失效排除项。同步清理 model 的 origin/historical 特例、store 的 historical 排序与只读投影。保留当代 revisions 和 record 时间线 |
| Topic 与 Proposal | `store.js` 328 仍有独立 migrate-topics 分支。撤掉旧 Topic 导入时联查 `proposal-migration.js`、sourceTopic、topicCurrent、旧 spec、测试与命令路由。仅在确认无现行 Topic 生产者后删除专用链。不得连带删除 Proposal 快照、ownership、上游 stale 和引用有效性检查 |
| 旧事件 | `files.js` 白名单中的 task.verify、task.adopt 作为候选，确认所有动态事件生产者后删除。task.feedback 有真实 Reviewer 写入，不按命名批删 |
| 面板与会话 | `pi/extensions/csl-task-session.ts` 70、75 的 storageSchema 同步唯一新值。`task-workflow.ts`、`task-plan-view.ts`、`task-detail.ts` 不再把合法 atomic 渲染成缺计划，展示原子理由。`task-steps.ts` 消费 n.progress，none 不造假进度。未登记只在 Mission UI 显示 |
| 同名概念 | 不删 `subagent-runtime.ts` 通信 checkpoints、对齐 checkpoint、MissionStore.checkpoint、guard-delivery 的消息关联、Progress 事件、review snapshot、子任务上游校验 |

## 五、全量切换与测试门槛

1. 在独立空白工作区和临时会话验证新组合。旧根非空或标识不符时 init 明确拒绝，禁止自动盖 marker、抹数据、后台迁移或把读取错误当空任务。Task 根含 artifacts、evidence、Proposal 等，Guard 状态另存，切换前分别盘点。停止旧调度及写端，核对未决外部动作。旧数据仅离线封存，任何移动、删除或重置须单独授权。失败则停止新调度，不能让旧程序打开新记录。
2. 同批更新生产者、读取者、CLI、插件注入、技能、默认英文提示和测试。先检查 `single-mission-runtime` 的最终变动，清除孤立 import、旧工具参数及测试引用。禁止通过旧接口 shim 让测试变绿。
3. 下表为待执行验证。本次未运行测试。

| 优先级与入口 | 必测断言 |
|---|---|
| P0 模块与分发 | 检查扩展真实加载，普通确认、修订、撤回、SOLO、Guard、子任务、恢复。对齐前无新任务或业务写入，v1 含完整计划，启动不改计划，无第二次确认或独立 Planner |
| P0 `tests/task-storage-v2.test.js`、`csl-tasks-core.test.mjs` | 重命名对应新格式并改 package 脚本。create/revise/读盘同样拒绝缺失、互斥、循环、伪原子结构。失败不留半写、父登记失败子项不启动、旧根拒绝且文件摘要不变 |
| P0 `tests/task-progress-e2e.mjs`、`task-evidence.test.mjs` | 同一进度在 context、完成写入、UI 一致。37/100 拒绝，100/100 允许显式完成。attempt A 报满后暂停，B 未报告不得完成，A 迟到写入拒绝。未知总量、空集合、纠正、里程碑缺一、零发现、none、缺目标证据均有正反例 |
| P0 `tests/guard-controller.test.mjs`、`pi-guard.test.mjs` | 假时钟与本地模拟业务，预留/登记/启动/领取/37条/关闭/归档前后断电。唯一 100 个位置、一个领取区间、一次结算。迟到身份、并发、权限错误、取消、暂停、无进展和 Goal 修复。37→38 有效，38→37→38 不重复奖励 |
| P1 `tests/pi-context-hooks.test.mjs`、`pi-task-overlay.test.mjs` | 更新真实 create 夹具，检查唤醒关联、编号、原子原因和目标 0/1、步骤 2/4、内部 37/100 同屏。未登记不可跳转伪任务 |
| P1 测试入口 | `npm run test:tasks` 不含全部测试。`tests/run-pi-tests.js` 已列 Guard 和 Overlay，检查脚本真实调用；独立执行 Node 22 类型剥离的 progress E2E。旧 migration 正向夹具改为旧格式拒绝测试。更新 CLI、归档、Proposal、评估夹具及所有真实 create 调用者 |
| P2 行为评估 | 比较相同输入下的原子误判、漏拆、漏报进度、额外模型调用、到启动耗时。逐包执行项目技能质量检查。只做 JSON 校验不能覆盖语义错误 |

发布阻断项为无法加载、越权执行、空计划旁路、错误计数导致提前验收、重复外部操作、破坏原数据或静默恢复旧格式。以上是静态审计和建议，不代表测试已通过。
