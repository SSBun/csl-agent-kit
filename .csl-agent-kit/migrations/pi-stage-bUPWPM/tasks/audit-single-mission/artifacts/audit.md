# 单 Mission 重构前审计

依据为 2026-12-28 工作树，HEAD `9a18a931`。下列路径相对仓库根，行号对应审计时工作树。仅静态审计，未运行测试、切换版本、读写线上计划或执行历史脚本。优先级按重复外部操作、越权控制、错误验收、可观测性排序。以下均为建议，产品尚未改动。

## 历史分层

- `9e5b8447` 从独立执行器转为会话内监督。旧目录扫描、inbox 检查、旧投递回滚演练仍有入口。不要再开发独立 worker 或迁移器。
- `c202bb4c` 增加底栏调度展示。多行计划和重名 ID 缩写仍服务于多实例。
- `96c292a2` 引入 Goal、独立轮次及工具回执。`c320a90c` 调整轮次焦点。`9a18a931` 引入只读 Evaluator 和连续缺口。当前未提交改动又让普通 Loop 接受完成和取消。不能按 HEAD 批量回退，否则会丢失现行关闭语义。
- 现存三种合同共用同一状态机。无 mode 的工具或 Task 路径仍有创建入口。指定 mode 的旧工具 Loop 只能从保存状态恢复。新 Loop 按 Task 关闭结算。Goal 另有独立评估。以后只允许显式 goal、loop 两种配置。

## P0　先定不可违反的约束

|编号|旧路径及问题|删除或重写|验收场景|
|---|---|---|---|
|01|`pi/lib/embedded-guard.ts` 37–38、270–355。active 仅指 waiting/running，terminal 包括可 restart 的 exhausted。create 检查 12 条上限、指令、同名目标、Task 重复。历史也占列表容量|删除列表去重和上限。一个持久 Session 一个 Runtime，最多一个未终结 Mission。分开判断占位、可派发、可恢复和可归档。Pending、Running、Paused、Blocked 均占位。评估中归 Running，重试耗尽和结果未知归 Blocked 的不同原因|不同名、不同 Task、重启、两个并发 create 均不能抢占。任意历史数量不影响新建。耗尽时允许明确关闭，不能删除绕过|
|02|`pi/extensions/csl-guard.ts` 60–125、167–184、192–235，`pi/lib/guard-runtime-preview.ts` 93–94。面板 P/S 和 `/guard pause/resume/stop/restart` 直接调用管理逻辑。Chat 写操作又拒绝 pending 执行。用户输入能中断当前派发|删除所有面板写回、控制子命令和活跃计划选择。保留 `/guard` 与底栏只读查看。唯一写入口为直接用户 Chat 的管理工具。保留自动轮隐藏 schema、实际工具拦截、子代理禁用。运行中收到用户输入先冻结派发并记录原 Attempt，等直接 Chat 明确意图再决定停止、暂停或核对|普通插话不等于关闭。面板、过期消息、自动轮均不能管理。运行中要求停止不能丢失，也不能让迟到回调写进下一 Mission|
|03|`embedded-guard.ts` 287–342、363–372、532–570。pending 下 hold 会变 unknown。stop 可以终结 unknown；resume 只清 Guard 状态。旧 resolve 混合 not_sent、receipt、reconciled|删除工具回执专用恢复。保留实际副作用核对。按 Mission、Run、Attempt、Task 和版本验证直接 Chat 的核对证据。停止请求立即禁止派发，有未决写入时保持占位直至核对。明确替换需先安全结束原使命，不能排队或自动重发。普通恢复重新读取 Task，分别处理暂停、阻塞、已关闭、过期、权限不足|模拟点击 Post 后遇人机验证。显示原 Task 原因，恢复只读核对，不重发、不跳轮。不能因 stop、替换、超时或重启丢掉未决记录|
|04|`embedded-guard.ts` 94–155、332–335、358–362，`bin/guards/runtime.js` 13–97。旧 guards 子目录、inbox v1、embedded-v2 rows、archive 与单独 evaluation 文件。Attempt 最多 100，按约 80KB 继续裁剪，检查点约 2MiB 上限，管理返回最近 5 条|新存储使用独立 schema 与文件名，不扫描、导入、回退或双写旧格式。删除 legacyIds、旧 inbox 阻断、旧计数修复、restoring 旁路。保留同一会话独占锁、进程身份、路径权限、原子写、工作区与会话验证。分离当前检查点、终态索引、每次执行和评估证据。终结持久化后再释放占位，崩溃可幂等恢复|旧数据不被加载或删除。新记录损坏不能当作空闲。重复启动只允许一个所有者。切换部署前人工停旧进程、核对在途动作，禁止旧版与新版并行派发。旧历史不出现在新面板|
|05|`embedded-guard.ts` 373–421、436–475，`pi/lib/guard-delivery.ts`，`pi/extensions/csl-context-hooks.ts` 355、382。旧消息用 guardId/wakeId，关联上下文注入、收件和工具门禁|删除多计划排序和全局 unknown 扫描。按单 Mission 的截止时间、唤醒超时、下一次到期定时。保存身份后发送。统一更换生产者、解析器、上下文消费者和结算身份，校验 Session、Mission、Run、Attempt 与配置版本。保留忙时等待、拒绝重复唤醒，区分未收件与已开始|旧消息、重复消息、过期评估和晚到 settled 不影响新任务。未收件超时沿用同一 Run，已收件未确认不能自动重放|

## P1　收敛领域模型和管理合同

|编号|位置|处置和验收|
|---|---|---|
|06|`embedded-guard.ts` 20–79、423–434、476–531、575–611；`pi/lib/guard-controller.ts` 1–109；`pi/lib/guard-loop.ts`|移除 mode 缺省、工具计划、工具绑定 Loop、tool/match/minimum/minimumDeliverySeconds、Receipt、reserved、deliveredAt、lastDelivery、配额、迟到回执、按调用成功数验收、旧提示词与专用 settle。删除 taskOnly 分流及 monitorsTask 恒真判断。普通 Loop 仍要核验身份和关闭状态。自动 Turn 预算从 minimum 解耦。旧字段和不合法的跨模式组合显式拒绝|
|07|`pi/extensions/csl-guard.ts` 185–235，`pi/lib/subagent-exposure.ts`|删除 batchVerified、工具回执采集及按配额过滤。保留工具前置检查、自动轮不可管理、已关闭只可报告、Agent 失败与中断区分。`guard_record_progress` 只接受真实消费的备注、阻塞及身份字段，移除未消费的 complete/completedUnits。备注不能证明完成|
|08|`embedded-guard.ts` 270–355、`csl-guard.ts` 105–137|用 current、history、inspect 区分活动状态和历史。去掉 list-first、短 ID 选择和 delete 才归档。保留内部稳定 ID，写操作校验期望 Mission 和版本。pause/resume/stop、核对、耗尽后显式重置、改期、修改指令全部通过 Chat。更新不隐式恢复。运行中的快照不改写，Loop 新指令从下一 Run 生效，Goal 不暗改原验收标准。显式替换若创建失败应报告已停止且当前空闲|
|09|`embedded-guard.ts` 176–268、436–459，`pi/lib/guard-loop.ts` 16–37|区分 Task 绑定和前台焦点。当前 Goal 在调度前严格检查 focus，Loop 根据轮次读取 Task。用户切换普通 Task 仍可能触发错误。建议保留绑定，焦点不符时显示等待原因，禁止抢焦点。运行中失焦保守中断并核对。拆开 ID 不符、hold、stale、Topic 变化和状态错误，展示 Task.reason。关闭 Mission 不自动取消用户 Task|
|10|`pi/lib/guard-goal.ts`、`guard-evaluator.ts`、`pi/agents/evaluator.md`、`bin/tasks/lifecycle.js` 141–160、279–298、`bin/tasks/store.js` 280|保留独立审核要求、里程碑和最终评估、逐项依据、旧 Gap 必须有去向、报告摘要与文件复核。Task 完成且最终目标通过才是 Goal 成功。未达标时保留 goalRepair 的原进度和重新验收。同步改请求、报告身份和角色说明。评估失败不能降级为通过。Session 重启缺少 evaluatorContext 时给出 Chat 恢复说明|
|11|`pi/lib/guard-loop.ts` 42–137、`bin/guards/schedule.js`|保留间隔、Cron 时区、rate/delay、skip/coalesce 及启动选项。delay 不应展示无效的 missed 选项。Run 固定绑定一个 Task，Attempt 可多次。completed 与 cancelled 各计一次关闭，取消保留警告，开放任务不前进。重试、取消、错过窗口分开计数。保留先存身份再创建 Task 的崩溃恢复。截止只停止新派发，终态注明期限到达，不能把未验证目标算成功|
|12|`embedded-guard.ts` 213–224、390–401、547–611，`guard-loop.ts` 104–121|分开记录唤醒未收到、无进展、执行失败和外部待核对。现 Loop 主要看已完成步骤高水位，Goal 还看 Criteria 和结构化进展。建议 Loop 使用真实推进标记，重复备注、改版本、回退再走回原进度不能无限重置预算。重试耗尽后仍占位|

## P2　面板、文档及清理范围

- `pi/lib/guard-label.ts` 的 activeGuards、重名后缀与多行布局改为唯一当前 Mission 摘要。`pi/extensions/csl-panel.ts`、`pi/lib/guard-status.ts` 保留公共面板和状态集成，不整文件删除。`guard-runtime-preview.ts` 把实时只读视图与 `pi/dev/csl-guard-preview.ts` 样例分开。空闲可看历史。按 Mission → Run → Attempt 展开，Goal 另列 Evaluation 和 Gap。历史不可恢复为活动对象。
- 概念替换仅限 Guard 领域。EmbeddedGuard → GuardRuntime，Guard 实体 → Mission，Plan → MissionConfig，round → Run，rounds → runLimit，wakeId → attemptId，guardId → missionId。operation 不再依赖 finished + 1。禁止全库替换 Task Plan、Task Review、Agent Turn、Session ID。保留 Guard 产品名及两个 Chat 工具名。
- 同步 `pi/GUARDS.md`、`skills/meta/agent-guard/{SKILL.md,references/tool-contract.md,evals/trigger_cases.json}`。删除旧工具示例、旧 ID 选择、面板写按键、旧回滚提示。核查 README 和九个翻译入口、package.json 注册以及 `tests/cli-install-output.test.js`，仅更新有语义变化的内容。不要移除技能注册。文档列出的 `/guard list` 和 `/guard inspect` 与当前解析器不一致。
- `experiments/guard-runtime/rollback.mjs` 退出旧版回滚验收。逐项提取 `cutover.mjs`、`embedded-smoke.mjs` 的锁、崩溃恢复和消息去重场景再淘汰旧夹具。`tests/pi-guard.test.mjs` 删除旧投递和兼容预期，保留时区、忙时、重复唤醒。`tests/guard-controller.test.mjs` 迁移 Goal/Loop、恢复与并发用例。未来改 Skill 时执行仓库要求的质量检查。

## 实施顺序与放行条件

先冻结状态转换和两类配置，建立新持久化及唯一写入口。再接入派发、恢复和两类验收，最后替换 UI、技能、文档及夹具。优先覆盖双创建、暂停后新建、停止未决写、重启未收件、迟到消息、已关闭未结算、换焦点、评估证据变更、期限到达和历史超过 12 条。上线前核对旧执行器已停止且无未决写入。没有旧数据转换步骤。以上场景是后续验收要求，本次没有执行。
