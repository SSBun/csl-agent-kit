# 两阶段 Task 分发实施与测试方案

基线为本地 HEAD `9a18a931` 加本次检查时的未提交修改。以下均为拟议改动。实施前复核工作区差异，尤其是已修改的 Task Store、Guard 与技能。目标是让首次正式登记即可看到完整执行计划，不新增 Planner 推理或第二次计划确认。

## 1. 用户确认与首次登记

1. Main Agent 在会话内理解目标、边界和完成条件。按现有确认模式展示目标，等待期间不创建新 Task、不分配任务编号、不启动子任务。修订只保留最终对齐版本，撤回则结束。SOLO 展示后继续。已有任务查询及恢复沿用既有入口。保持原有纯问答和探索豁免。
2. 对齐后按需只读获取 Memory、SOP、Skill 和代码事实。准备期间禁止业务写入、批次领取和实际执行。若事实改变授权范围，返回对齐。确认前后如会话中断，未登记的普通任务只能从会话恢复，无法确认授权时重新对齐。
3. Main Agent 在同一上下文内确定原子操作、顺序步骤或依赖图，并为每个本地节点选择进度策略。直接提交一次包含目标和计划的 `create`，再 `task_focus`、`start` 并同步焦点。首次可见版本 v1 / Plan v1 已有计划，启动 v2 不改变计划。无额外规划调用。创建成功而启动失败时读取同一 ID，核对目标、版本和依赖后继续，不重复创建。
4. 独立子任务沿用先子后父。对齐覆盖整个分解后先按完整计划登记 pending 子任务，父图引用其 ID，父图登记成功且节点就绪后才启动。父图创建失败保留清单和子 ID，重试先核对归属，不启动孤立子项。只有计划交付的 `intent:plan` 记录产出方案本身的工作，不启动方案中的实施。

修改 `skills/meta/task/SKILL.md`、`references/operations.md`、`references/progress.md`、共享对齐协议及实际注入的 Contract、Guard 指令与 CLI 示例。同步检查 task-grill、创建脚本、文档和评估夹具。区分协议与强制能力，CLI 可验证计划结构，无法单凭 JSON 证明用户已确认、语义拆解正确或工具从未提前执行。

## 2. 最小数据改动

保留 `bin/tasks/model.js` 的顶层 `steps` 与 `graph` 互斥输入及现有图文件。新增持久化 `planContract:1`（由 Store 写入）和可选 `atomicReason`。模式由结构唯一推导，避免两份计划。`store.js` 的 create 删除缺省 `{steps:[]}` 回退，create/revise 在任何提交前共享严格校验。同步更新字段白名单、record、图加载、历史版本、reset 和上下文投影。旧版客户端无法识别新字段，读写端同版发布。

| 输入 | 新规则 |
|---|---|
| `steps:[]` | 必须有非空 `atomicReason`，不得同时指定图。多阶段或有可追踪中间结果时不得选择原子模式 |
| 非空 `steps` 或 `graph` | 禁止 `atomicReason`，本地节点必须有 `description` 和 `tracking`。保留唯一 ID、无环、单一归属及边类型检查 |
| `taskId` 引用节点 | 进度归子任务，拒绝父图重复声明 tracking |
| `tracking` | 新增仅含 `mode: none` 的显式选择。沿用 `count`、`milestone`、`open` 名称和原参数约束，未知总数允许暂缺 |

推荐在 `bin/tasks/progress.js` 提供统一的有效追踪判断，替换 lifecycle、store、进度投影和 Pi UI 对对象真值的判断。`none` 不建 attempt、不接收 progress、不绘制内部进度。`task-workflow.ts` 和 `task-plan-view.ts` 区分明确原子、旧记录无计划、正常计划。应用内默认文案用英文。

批次回归样例（以下为拟议 create 输入，仅使用本地模拟记录）。

```json
{
  "title":"Process one batch",
  "scope":"Exactly one range of 100 positions",
  "targets":[{"id":"delivery","description":"Record a terminal outcome for every position and produce a summary."}],
  "steps":[
    {"id":"check","description":"Verify execution prerequisites","tracking":{"mode":"none"}},
    {"id":"claim","description":"Claim one range","tracking":{"mode":"none"}},
    {"id":"process","description":"Record verified terminal outcomes by position","tracking":{"mode":"count","unit":"positions","total":100}},
    {"id":"verify","description":"Reconcile positions and export summary","tracking":{"mode":"none"}}
  ]
}
```

## 3. 执行、重规划与兼容

- `bin/tasks/lifecycle.js` 在新契约节点完成前检查当前计划、generation、attempt 下的有效进度。已知 count 必须达到有效总数，未知总数收尾时补齐总数与最终计数。空集合如不符合现有正总数限制，提供显式零结果证据分支，仅限原本未知总量且无已完成记录。milestone 要覆盖全部约定 ID。open 可无发现，但必须给出最终结论。none 保留结果要求。所有模式仍需显式完成节点、逐目标证据、集成和审查。进度回退沿用 correction 和序号校验。不能用详情页百分比代替证据。
- 首个已验证结果、重要批次和收尾时上报，脚本携带计划版本、generation 和 attempt。不能依靠最终计数证明中途已持续上报，行为评估另查事件序列。暂停恢复后核对持久结果再恢复计数，未确认的外部效果先查证。
- 现有 revise 要先停活动节点并调用 reset。首版保留其保守失效规则，归档原计划及契约字段，清理旧原子理由，重新校验证据后才能复用成果。禁止直接恢复旧进度或重复业务动作。只改进度总数用现有机制。已有有效计划的 resume 不重复 create，Goal Repair 保留原恢复语义。
- 无版本标记的存量记录、历史图和迁移输入按旧规则读取，不能隐式补为原子。已完成记录只读兼容，运行中旧任务按旧规则恢复，首次主动 revise 升级。旧空计划在安全边界提示补规划，已有业务结果先核对，禁止追造历史。新写入不得通过省略标记降级。回滚前停止新写入，保留原始备份，用兼容读端读取新增记录，禁止直接切换至拒绝新字段的旧版。

## 4. Guard Loop 调度与故障恢复

`pi/lib/guard-loop.ts` 的 `prepareLoop` 当前保存轮次后建空任务并启动。`roundTask` 不接收 pending，`embedded-guard.ts` 的唤醒、工具前检查、结束、恢复和结算均有读取任务的路径。必须整体切换。

1. 对新 task-only Loop，沿用轮次持久化和固定 ID，增加注册阶段标记及绑定信息（Guard ID、轮次、Task ID、instruction、criteria、scope）。只预留调度记录，首次唤醒传递已授权目标及固定 ID。Guard 运行时显示待登记，Task UI 暂无正式记录。
2. 未登记时仅允许准备和登记路径。建议由宿主暴露绑定当前轮次的注册操作，复用标准 create 校验和存储，核对目标与范围，由宿主写入轮次绑定并回读。恢复时核对该绑定，不能只按相同 ID 接管。先验证实际工具拦截覆盖范围，通用 shell 无法仅凭命令文本保证只读。未能可靠隔离时，准备期间只开放受限读取和注册入口，不放行任意 shell。正式登记后才允许 focus/start，启动校验通过后恢复原授权工具。暂停、阻塞、超时及停止始终优先。
3. `embedded-guard.ts` 中所有提前查询统一使用轮次解析器。预留后无文件只在明确未注册时允许，同 ID 冲突、损坏、权限错误或已登记文件丢失必须停下。写入后尚未确认时，按绑定和目标恢复 pending，启动成功未回写时恢复活动任务。重复唤醒或并发注册只允许一个成功，失败方先回读。无 Task 的失败受重试与时限约束，不记完成、不推进下一轮。已关闭轮次仅结算一次。保留 completed/cancelled 计轮及取消警告。
4. 已有 `initializing` 轮次区分是否已建档。已建档沿旧恢复规则核对，未建档的 task-only 轮次复用预留 ID。旧工具绑定 Loop 保留原收据、防重和目标校验，若仍需新建任务则通过专用兼容适配器生成明确的交付与核验步骤，禁止通用空计划旁路。Goal Guard 继续监督现有任务，Evaluator 不参与首次规划。
5. `settleLoop` 当前以完成节点数等衡量进展。为同轮持久化节点进度高水位，按节点计数或已覆盖里程碑集合判断新增，保留节点完成信号。首次登记只记一次，重复报告、回退再补、仅版本变化和重启不得重置重试预算。open 文本更新不直接当作可证明的业务推进，明确其超时风险。换轮清空，换计划不得仅因版本号变化而刷新预算。

## 5. 实施顺序与验收

先补失败夹具和兼容读端，再实现共享校验、进度完成条件与 UI。随后接入普通会话、子任务、Guard 注册与恢复，更新所有生产调用者和示例，最后同时开启严格写入与新入口。避免中间版本让 Guard 仍提交空计划。首版不做独立 Planner、自动模板缓存或增量保留任意节点状态。

| 验证入口 | 场景与必须断言 |
|---|---|
| 对齐行为评估及工具调用轨迹 | 确认、连续修订、撤回、SOLO、准备期间扩大范围。确认前零新任务和业务写入，最终目标仅登记一次，不额外请求确认计划，不调用 Planner。记录从对齐到 start 的耗时及模型调用数，与相同输入基线比较 |
| `tests/task-storage-v2.test.js`、`tests/csl-tasks-core.test.mjs` | 缺计划、空理由、缺 tracking、非法混用、循环图均拒绝且无半写。正例覆盖原子、顺序、并行汇合、子任务归属、父登记失败重试，v1 计划完整，v2 只启动。检查 expected 冲突和恢复 |
| `tests/task-progress-e2e.mjs`、`tests/task-evidence.test.mjs` | 37/100 禁止完成，100/100 不自动关闭。重复位置不累计，未知总量、空集合、缺里程碑、open 无发现、none 非法上报、纠正、旧 attempt、暂停和改计划。无目标证据或审查决策仍拒绝 complete |
| `tests/guard-controller.test.mjs`、`tests/pi-guard.test.mjs` | 用假时钟、模拟工具与临时目录。在预留、唤醒、提交、启动、首次业务动作和结算前后注入崩溃，断言同轮同 ID、最多一次领取。覆盖目标冲突、并发、超时、停止、取消、权限失败、旧 Loop 收据和 Goal Repair。37→38 有推进，38→38 和 38→37→38 无新增 |
| `tests/pi-task-overlay.test.mjs`、`tests/task-storage-migration.test.mjs` | 新旧记录并存、旧图读取、迁移、历史版本、原子标签、无虚假进度条。批次执行中同时显示目标 0/1、步骤 2/4、内部 37/100。验证旧任务恢复和首次修订升级 |
| 会话端到端 | 普通会话与 Guard 各运行一次相同的本地 100 条模拟任务，核对事件顺序、计数和批次汇总。第 37 条中断后恢复，最终 100 个唯一终态、一个区间、一个 Task、一次结算。禁止真实账号操作 |

实施阶段获得测试授权后，先运行 `npm run test:tasks`，再用 Node 22 支持类型剥离的环境单独执行 Guard、Overlay、迁移测试以及 `node --experimental-strip-types tests/task-progress-e2e.mjs`。当前 `test:tasks` 不包含这些独立入口。修改技能后逐包运行 `node evals/scripts/evals.js check <skill-dir>`，另做对齐行为回归。保留失败样例、事件序列、耗时与调用次数，任何提前业务操作、重复领取、静默丢失记录或验证旁路均阻止发布。
