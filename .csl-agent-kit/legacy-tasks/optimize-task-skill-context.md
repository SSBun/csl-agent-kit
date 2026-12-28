---
legacy: true
task_id: optimize-task-skill-context
reason: historical
source_sha256: 81b39dcc4653ee423c77ed03543bcfd352f5368cc8f0e8d7fcfc38279b6407dc
---

# 精简 Task 主技能并统一英文的优化方案

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 17:01)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/optimize-task-skill-context/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/optimize-task-skill-context/original.md)

```
# 精简 Task 主技能并统一英文的优化方案

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 17:01) |
| Artifacts | [Artifacts](../artifacts/optimize-task-skill-context/) |
| Kind | Plan |

## Scope

实施已获用户明确授权（“begin do optimization”），在原记录继续，不新建任务。范围为 Task 核心入口精简与英文统一、独立 task-execute、topic 改名 task-topic、移除 task-maintenance 和 Task 中的旧 Memory 介绍，并同步直接消费者、发现与校验。保留现有授权、暂停恢复、审查与证据门禁。Memory 运行时、服务、配置、schema 和记忆数据以及其他未提交工作不属于本次修改范围。

## Decisions

1. 先精简职责与重复内容，再统一英文，避免翻译即将移除的历史说明。
2. 主入口只解释 Task 系统的核心概念、概念关系、关键不变量及独立技能选择；执行顺序、命令和详细规范由按需读取的独立 Skill 承载。不通过把正文移出后仍强制全部读取来制造长度下降。
3. 保留授权、暂停恢复、Required 审查义务、证据失效和最终验证约束；不借文档优化修改 CLI 状态模型或自动迁移历史数据。
4. 英文统一覆盖主文件、Task 自有参考、执行必读共享协议及其链接标签；保持命令、标识符、状态值、schema 和数据兼容，不将其扩展为历史任务记录翻译。
5. 主入口建议以 500–800 个仓库估算 tokens 为优先目标，保持首次加载不超过 1,000；不再以原先约 80–120 行的完整执行入口为结构目标。预算为待实施验证的指标，以核心概念完整和技能选择清楚为先，不通过长行或弱化约束达标。
6. 删除日常执行正文中的 deprecated 目录说明和已停用技能的新调用分支；必要历史兼容仅在恢复相关旧状态时加载，并保留既有 Required 义务、Approved 数据读取及不可擅自替换审查的行为。同步修正直接消费方中将停用能力描述为可用的不一致，不移除 CLI 兼容枚举。
7. 主入口保留五组核心概念：Task 与独立可验收结果；Target 与用户授权；Task/Plan/Queue 的职责与可选 Topic；任务状态与审查状态的区别；证据、审查与 Completed 的关系。仅附精简的场景到独立技能映射，要求进入相应操作前读取该技能。Memory 系统介绍不再作为 Task 核心概念，且不搬入其他 Task 技能。主入口不包含 CLI 命令、记录模板、评分表、审查账本 schema、暂停摘要字段、维护流程或历史目录说明，也不要求无条件通读所有下游技能。
8. 详细流程以独立 Skill 为入口，优先复用 task-plan、task-queue、task-review、task-mode，以及改名后的 task-topic。普通单任务执行由独立 task-execute 技能承接，统一负责激活、记录、自查、自评、审查编排、验证与完成；暂停恢复仍复用现有参考，不为每个章节新建 Skill。共享记录、对齐和证据规范可以保留为该执行技能及相关专用技能的 references/共享协议，但其他技能不能再以读取主 task 全文作为获取细则的入口。task-review 继续只负责一次只读审查，不吸收负责人执行职责。按用户最新要求删除 task-maintenance 技能包及其活动发现/分发/文档入口，不移入 deprecated，不创建替代维护技能、兼容别名或新的清理流程。历史任务与报告中的既有记录保留。
9. 必须分别核算主入口和每个实际操作的加载集合。主入口只加载所选专用技能；进入实现、规划、Queue、暂停恢复或审查时，才由相应 Skill 在必要时读取对齐协议和其他依赖。第二阶段压缩共享对齐入口，条件化配置细节、颜色字节样例、评测数据包及维护校验说明；保留模式、授权等价、确认/探索/委派/安全边界的完整决策语义。常见操作启动必读集合建议预算为 3,000–4,000 个仓库估算 tokens；宿主注入 Contract 另列，不将主入口缩短冒充全部执行上下文已经降低。
10. task-plan/task-queue 直接引用的 Capability Preflight 与 Execution Log，以及任务文件校验对章节/原句的断言，必须随内容搬移调整。只更新直接受影响的契约查找，不能削弱运行时状态、审查及证据校验；不扩展为测试体系重写。
11. 用户要求将 topic Skill 改名为 task-topic，与其他任务技能使用相同前缀。实施时同步技能目录、frontmatter 名称、发现/分发清单、活动规则和其他 Skill 的加载提示、相对引用及文档链接；核对名称/路径动态构造的消费者。Topic 领域概念、现有 CLI 的 topic 子命令、数据目录和历史任务记录不因技能改名而机械改写。
12. 用户将 Memory 系统重写明确为后续工作，本次先移除 Task 主文件、拆分后的任务规范以及相关 Task 注入说明中的 Memory 系统介绍和架构细节，不将这些说明复制到新 task-execute 或其他 Task 技能。现有独立 Memory Skill、运行时代码、桥接、服务、配置、schema 和记忆文件保持原状；移除说明不等于停用或重写 Memory。若现有任务流程仍依赖必要接入约束，仅保留准确的最小引用，不重复介绍其组织、后台维护或迁移机制。

## Plan

1. 冻结当前交付物与实际内容身份，记录逐 Target 证据及 R2 assessment，发起 fresh、只读、无 worktree 的 task-review。
2. 核对反馈并修复确认的问题；刷新受影响证据、自评、assessment 和必要的新审查，保留稳定 finding ID 与停滞门禁。
3. 审查通过后核对最终内容和已登记证据，执行获准最终检查，记录 Verification 并完成原任务。未获测试授权，不运行 npm run check/check:cli 或测试套件。

## Execution Log

### 001 — 当前体积与主要问题

已读取完整 Task 主文件、目标对齐协议、状态转换协议和审查分级协议。主文件当前为 57,941 字节、55,469 个 Unicode 字符、337 个内容行；仓库检查器包含末尾换行产生的空行，计 338 行。空白分隔词项为 7,621，含 1,108 个汉字。skill-quality 的初始上下文估算为 13,916 tokens，算法为 JavaScript 字符串长度除以四，并包含 agents 文本，不能当作模型精确分词数。

现有质量检查无失败，存在 context-budget 与 long-skill 两项警告；确定性路由夹具 20 例、0 次误触发，不证明真实 Agent 行为。主文件开头声明 adversarial-review 已停用，后文和共享审查协议仍描述可调用分支；需在实施方案中统一当前行为与历史兼容。工作区已有大量其他未提交改动，包含目标主文件和共享协议，本轮未修改这些内容。

### 002 — 必读依赖、内容归属与联动范围

按质量检查器同一算法，主技能及 agents 为 13,916 个估算 tokens；加启动必读的目标对齐和状态转换协议为 25,229；再加审查前必读分级协议为 27,871。上述集合不含宿主注入 Contract、存储规范、实际任务正文和可选参考，也不是某一模型的真实 token 用量。

按不解析围栏内样例标题的章节边界统计，审查分类/交接、Result、Review Assessment、账本和报告合计 17,172 字节，约占主文件 29.6%；Self Assessment 为 7,369 字节、约 12.7%；Execution Log 为 4,546 字节、约 7.8%；两处 Topic 说明合计 2,452 字节、约 4.2%。这些为内容归属统计，不代表各部分可以全部删除。首次主文件读取曾因工具 50 KB 上限截断，已补读剩余内容。

task-plan 与 task-queue 链接到主文件 Capability Preflight 与 Execution Log 锚点，tests/task-files.test.mjs 存在对主文件章节和原句的直接断言。共享审查分级、Queue 和注入 Contract 仍描述 adversarial-review 调用路径，需在实施中消除停用状态与当前调用说明的不一致。普通运行时 Markdown 依赖文件均存在；示例产物路径是占位链接，不将其误判为缺失依赖。本轮没有执行单元测试、项目测试、Agent 行为回放或 npm run check；package.json 确认 check 与 check:cli 都会间接执行测试。

方案已将当前规范统一英文、删除非必要历史说明、保留核心流程、按阶段读取细节及依赖集合预算落实到 Decisions/Plan。仅任务记录和其精确索引项由本轮写入；主技能及其他请求交付物未修改。实施尚未开始，记录保留 Pending，未将待实现 Target 勾选或虚构完成证据。

### 003 — 主技能仅保留核心概念，操作细则由独立技能承载

用户进一步明确主技能只保留 CSL Agent Kit Task 系统的核心概念，Agent 应从其他隔离的技能文件读取详细信息。本轮据此修订 Decisions、Plan 与 T2：取消将完整执行骨架和大量记录细则保留在主入口的结构；改为核心概念加精简技能选择表，详细流程以独立 Skill 为入口。

优先复用既有 task-plan、task-queue、task-review 等技能；普通单任务执行拟由一个独立 task-execute 技能承接，不将每个记录章节都扩张为新 Skill。其内部仍可复用已有参考和共享协议，主入口不强制预加载它们。主入口优先预算调整为 500–800 个仓库估算 tokens、上限 1,000；此为方案目标，尚未生成或测量新技能。原 001、002 的当前版本测量仍为分析基线；本条替代其对未来结构的描述，不改写历史观察。本轮只更新规划记录，未开始技能拆分或实现。

### 004 — Topic 技能前缀与维护技能职责

用户要求将 topic 技能改名为 task-topic，并询问 task-maintenance 的用途。已读取两份完整 SKILL.md；topic 是跨任务共享规格的维护入口，task-maintenance 是显式请求的历史 Memory/Task 数据及旧目录整理工具，包含过时知识删除/合并、历史产物迁移、字节一致的重复项删除和空目录删除，要求精确变更集及现有写入/验证工具。它不负责日常任务状态更新、后台 Memory 维护或统一数据根迁移。

已将 task-topic 命名和必要活动引用更新加入方案，保留 CLI/数据模型/历史记录边界。task-maintenance 从主入口日常职责映射中移出，保留可选手动整理用途；用户本轮未要求实际清理、删除或停用它。本轮未重命名技能目录或修改技能正文。

### 005 — 删除维护技能，Memory 介绍退出本轮 Task 规范

用户确认可以移除 task-maintenance，并说明将重写 Memory 系统，本次重构可先移除 Memory 系统介绍。本条替代 004 中保留可选维护技能的未来决策，以及 003 对 Task/Memory 关系属于主入口核心概念的安排；不改写这些历史记录。

只读盘点确认 task-maintenance 包当前有五个文件：SKILL.md、agents/openai.yaml 和三份 eval JSON。活动引用出现在 Claude 显式技能清单、README、任务文件契约校验及 agent-migration 的路由夹具。Task 家族正文有 Memory 读取步骤，注入 Contract 的 Task and Memory 小节还描述后台维护和存储细节；实施时区分介绍性内容与当前仍需遵守的最小接入约束，避免将说明搬到新任务技能后继续加载。此盘点限定于所查当前来源，不声称已穷举仓库外安装或全部动态路径。

已更新 Scope、Decisions、Plan 和 T5/T6，明确删除维护技能及活动入口、移除 Task 说明中的旧 Memory 介绍；Memory 重写留待后续，现有运行时和数据不在本次删除范围。本轮仍只写规划记录，未实际删除技能、停止服务、修改 Memory 或清理任何历史数据。

### 006 — 开始实施与能力预检

用户已要求开始优化，沿用已逐轮确认的重构范围和原计划记录；resume 成功并通过真实 task_focus 绑定。本次不创建 worktree，不委派实现写入。已核对当前源码与未提交改动，47 个直接范围文件的原始工作树内容保存在本机临时基线 `/var/folders/lr/zrjft2s57_38p9t1ctj4_57m0000gn/T/csl-task-optimize-before-trwxav5w/`，用于区分本次变更与此前改动；不是 Memory 数据或历史迁移。

已核对独立审查能力：内置 reviewer 支持 fresh 上下文且工具仅为 read、grep、find、ls、watchdog_diff、contact_supervisor，具有实际只读限制；后续发起前按 csl_review_config 解析精确模型。当前允许 Skill Quality、JSON/Markdown/引用检查、语法及 diff 检查；未获单元测试、项目套件或 Agent 行为回放授权。主文件与共享协议当前完整内容已读取；此次先保全有效规则归属，再缩短必读集合。

### 007 — 完成第一轮结构拆分

已将 task 主入口改为核心概念与独立技能映射，新增 task-execute 承接执行流程及记录、产物、自评、暂停恢复、审查循环和 finalize 参考。原执行夹具移至 task-execute；原 topic 包已改为 task-topic，task-maintenance 五文件技能包已移除。共享对齐协议拆出显示与评测细则，状态和审查协议统一英文。规划、Queue、Review、配置技能、Claude 清单和 README 已同步直接引用；Task 注入 Contract 的 Memory 系统介绍已移除，Memory 运行时和数据未由本任务修改。

首轮 Skill Quality 观察：task 36 行、825 个估算初始 tokens、0 失败与警告，随后进一步精简，最终值待复测；task-execute 67 行、1,804 个估算初始 tokens、0 失败、1 个体积警告，必要门禁保留，不为预算删除保障。已更新与拆分/移除直接相关的现有契约校验及资源路径，删除只服务于已移除维护技能的校验；未执行这些测试，未修改 Task/Topic 核心状态实现。

当前进入自查阶段：检查所有受影响保留包、实际发现/分发路径、链接与锚点、规范语言、规则归属、以及基线差异。检查结果尚未作为完成证据，所有 Target 仍待逐项记录。

### 008 — 自查结果与验证边界

九个受影响的保留/新增技能包 Skill Quality 均 0 失败；task 与 agent-migration 无警告，七个其他包仅有初始体积警告。task 当前为 2,947 字节、36 行，含 agents 的初始估算从 13,916 降至 788 tokens。单任务启动规定读取集合（主入口、执行技能、对齐、状态及记录规范）从 25,229 降至 8,768 个估算 tokens；已把新技能和参考计入，不把移出正文冒充零成本。原 3,000–4,000 启动预算建议尚未达到，保留正确性规则优先；这不是用户要求的硬验收阈值，也不是模型真实用量。原始统计与明确文件集合见 [context-metrics.json](../artifacts/optimize-task-skill-context/evidence/context-metrics.json)。

Markdown 解析核对 26 份说明中的 132 个本地链接/锚点，无缺失；Task 运行说明中无汉字，输入语言覆盖夹具保留原语言。Claude 清单全部路径存在；Cursor/Codex 指向共享 skills 目录、Pi 包配置也指向该目录。安装 dry-run 三目标成功，但其输出不枚举叶子技能，因此未用它证明具体技能发现。npm pack dry-run（禁用脚本）列出 220 个文件，包含新 task-execute/task-topic 与六份执行参考，排除旧 topic 和 task-maintenance。

实际运行现有 Contract 读取脚本，输出包含 task-execute/task-topic 路由及确认模式解析，不含 Task and Memory 介绍；该输出不证明现有会话已重新加载。三份受影响测试文件与 CLI 的 node --check 通过，任务全图 validate 通过；未运行任何单元测试、项目测试套件或真实 Agent 行为回放。首次并行安装预览因输出目录创建顺序失败于 shell 重定向、未执行命令，目录就绪后单独重跑成功。

原始工作树基线覆盖 47 个文件。tests/cli-install-output.test.js 的完整初始快照未捕获，但本轮对它只有工具记录可证的一行 owner 读取路径更改；补充差异按该精确替换重建并标注限制，不把其余当前字节宣称为原始快照。其余无关未提交改动保留，未修改 Task/Topic 状态实现或 Memory 运行时/数据。下一步冻结实际范围、逐 Target 记录证据并发起 R2 独立只读审查。

### 009 — 首轮审查反馈、修复与范围归属纠正

已将 Reviewer 19561a40-118e-45fb-bf43-7d7bb258f168 的完整反馈保存为 reviews/round-01.md 并登记 digest；反馈包含 TR-1 断言大小写问题、TR-2 当前快照身份未由审查工具独立计算、TR-3 初始差异含范围外 README 徽章删除。保存后返回 In Progress，保持 Required，三个 ID 均进入本轮账本，不由主 Agent 单方面关闭。

在修复前执行 check-evidence，旧冻结身份返回 snapshot verified，未观察到原审查快照的 60 路径漂移；这属于主 Agent 的机械核验，不冒充 Reviewer 独立运行。TR-1 已以最小一行修改使断言匹配正文的小写 planning，保留“规划接受不等于执行许可”的检查；node --check 通过，未运行测试。

核对原始基线、实际源码与本次精确工具编辑：README 仅五行能力/技能/导航表格由本任务修改；首屏八个徽章删除发生在这些已记录编辑之外。未独立确认该并行编辑执行者，不将它归入本任务，也不恢复徽章。初始 task-owned.patch 因整体文件前后比较而包含该外部 hunk，不能继续称其全部为本任务独占差异；旧证据保留，新 [task-owned-review-02.patch](../artifacts/optimize-task-skill-context/evidence/task-owned-review-02.patch) 仅保留本任务编辑，[parallel-changes-review-02.patch](../artifacts/optimize-task-skill-context/evidence/parallel-changes-review-02.patch) 单列八个徽章删除，[scope-attribution-review-02.json](../artifacts/optimize-task-skill-context/evidence/scope-attribution-review-02.json) 记录基线、仅本任务叠加值与实际完整文件身份。实际 README 字节保持不动。

新改动范围文件为 changed-scope-review-02.json，仍覆盖 52 个交付路径；完整文件身份包含被保留的并行内容，任务 patch 不声称独占全部当前字节。scoped diff --check 再次通过。Skill 源和主入口字节没有因本轮修改而变化，原九包质量、链接、分发和长度检查仍适用于相同源码。下一步更新 T3 证据、生成新冻结身份、主 Agent 核对身份后发起 fresh 复审，要求逐项核对 TR-1/2/3。

## Task Summary

**Task 核心入口**：[task](../../../skills/meta/task/) 仅保留核心概念和操作技能选择，统一英文并缩短首次加载。

**Task 单任务执行**：[task-execute](../../../skills/meta/task-execute/) 承接执行、恢复和完成流程；详细记录、产物、自评及审查按需读取，原执行夹具迁入该包。

**Task 规划**：[task-plan](../../../skills/meta/task-plan/) 改为独立操作入口，更新记录与执行交接引用，移除 Memory 系统介绍。

**Task Queue**：[task-queue](../../../skills/meta/task-queue/) 更新子任务执行、父级集成验收与审查规范归属，保留顺序和停止边界。

**Task Topic**：[task-topic](../../../skills/meta/task-topic/) 从 topic 更名，更新技能名称和契约入口，Topic 命令与数据模型不变。

**Task 审查**：[task-review](../../../skills/meta/task-review/) 更新负责人流程与反馈持久化引用，继续只做单次只读审查。

**Task 模式配置**：[task-mode](../../../skills/meta/task-mode/) 接收移出的配置路径与身份解析细则，保持设置与实际授权分离。

**Task 共享协议**：[protocols](../../../skills/meta/csl-tasks/shared/protocols/) 精简并统一英文，将目标展示和评测细节分离，保留对齐、状态、风险和证据门禁。

**Task 维护技能移除**：[meta 技能集合](../../../skills/meta/) 删除 task-maintenance 包及其五个文件，未建立替代或归档技能。

**Task 注入规则**：[agent-hooks](../../../skills/meta/agent-hooks/) 更新实际执行与 Topic 技能路由，移除 Memory 系统介绍，保留行为门禁。

**迁移路由夹具**：[agent-migration](../../../skills/meta/agent-migration/) 移除指向已删除维护技能的示例调用。

**Claude 分发清单**：[plugin.json](../../../.claude-plugin/plugin.json) 注册 task-execute/task-topic，移除旧技能入口。

**项目入口文档**：[README.md](../../../README.md) 仅同步任务技能清单和 Topic 链接，保留其他已有文档改动。

**契约校验**：[tests](../../../tests/) 更新独立规范的读取路径和受影响断言，移除只服务于已删除技能的校验；未执行测试。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 核心入口 788 个估算 tokens，详细流程单一归属；两阶段加载集合与目录未增加替代清理机制。见 context-metrics.json 和 Task Summary。 | 启动集合仍为 8,768，未达到规划中的 3,000–4,000 建议预算；必要规则未为预算删减。 |
| 稳定性 | A | 九包质量检查、132 个链接/锚点、语法、实际 Hook 输出、分发预览和任务结构验证通过；核心运行时实现保持原状。 | 未运行单元/项目测试或真实 Agent 行为回放；静态规范检查不证明实际会话选择、加载或执行行为。首轮断言大小写已修正，范围归属证据已分离。 |
| 完整性 | S | 六项有效要求的产物已落实；英文规范、概念入口、独立执行、Topic 前缀、维护技能移除和 Memory 边界均有可观察证据。 | tests/cli-install-output.test.js 完整初始快照缺失，精确一行修改有工具记录。README 并行徽章删除保留，已从任务独占差异中分离；不将其认证为本任务改动。 |

## Target
- [x] T1: Task 主技能及其执行所需说明统一为英文。
- [x] T2: 主技能只保留 CSL Agent Kit Task 系统的核心概念和必要技能选择信息，Agent 按操作场景读取其他独立 Skill 的详细规范，不弱化现有授权、恢复、审查及验证保障。
- [x] T3: 以可复现长度统计、规则归属映射及检查结果证明精简效果和引用完整性。
- [x] T4: topic Skill 使用 task-topic 名称和目录，必要活动发现、加载及链接同步更新。
- [x] T5: task-maintenance 技能包及活动发现、分发、文档和调用引用移除，历史任务与报告保持原状。
- [x] T6: 重构后的 Task 说明不包含旧 Memory 系统介绍，现有 Memory 运行时、服务、配置和记忆数据保持原状，重写另行处理。

## Result

- T1: 26 份 Task 运行说明的 Markdown 核对无汉字、132 个本地链接/锚点无缺失；见 evidence/reference-check.json，路由输入夹具保留原语言。
- T2: task 主文件仅核心概念与技能映射，36 行、2,947 字节，含 agents 初始估算 788；执行及六份详细参考由 task-execute 按场景加载。
- T4: task-topic frontmatter/目录、Claude 清单、README、Task 路由同步；npm pack dry-run 包含 task-topic，排除旧 meta/topic；CLI topic 子命令及数据模型未改。
- T5: task-maintenance 五文件包删除，活动清单、README、调用夹具及依赖校验已移除；包预览排除该目录，历史任务和报告未改写。
- T6: Task 核心/执行说明不介绍旧 Memory 系统，实际 Contract 输出无 Task and Memory 小节；本任务的精确改动清单不包含 Memory 运行时、服务、配置或数据路径。
- T3: context-metrics.json 明列前后估算集合；九包 Quality 0 失败。review-02 任务差异与并行徽章删除已分离，scope-attribution-review-02.json 标注完整文件身份和归属；旧证据保留且更正，不将并行修改认证为本任务。
- Review gate: Passed — fresh 只读复审 43868d8a-e59d-48a7-8277-4722003d7f8c 的 round-02 无新增问题与目标阻断风险，TR-1/2/3 均 resolved；主 Agent 当前 check-evidence 核对 65 路径身份与两份报告通过，按精确快照原子关闭账本。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 核心 Task 技能拆分的 fresh 复审；保留首轮 Required 与 TR-1/2/3，修正断言并分离并行差异。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/optimize-task-skill-context/evidence/8c1f30e29b8fb98628251ee51ddbb0928d13d1146c233d9f66e42f2911c7e93e.json#8c1f30e29b8fb98628251ee51ddbb0928d13d1146c233d9f66e42f2911c7e93e
- Evidence: Result T1–T6、Execution Log 009、当前 Self Assessment，review-02-self-check.json 和 scope-attribution-review-02.json；源码仅一行断言变更，原 Skill 检查仍适用，未运行测试。
- Task fingerprint: 3589eecf8b4e751ec968df7bd840fbea4138439e97f723db5a779eb7ee36bc67
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/optimize-task-skill-context/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/optimize-task-skill-context/evidence/5cd6c9107ae5a65c70c5121ec3ed7d902543fe9c7220940141bb463350d087df.json#5cd6c9107ae5a65c70c5121ec3ed7d902543fe9c7220940141bb463350d087df | findings | 22790c5b16c4da5cbb4579fa024566181d42913fccc0788d54fabf955da9a09a |
| 02 | [Round 02](../artifacts/optimize-task-skill-context/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/optimize-task-skill-context/evidence/8c1f30e29b8fb98628251ee51ddbb0928d13d1146c233d9f66e42f2911c7e93e.json#8c1f30e29b8fb98628251ee51ddbb0928d13d1146c233d9f66e42f2911c7e93e | no blocking findings | 9c82bf72133162c4c05350854f5c92e8ba45a1e6588b363c6baf2be0b38bc5be |

## Verification

- Passed: 复审后最终核对：65 命名路径快照 verified、两份 managed 审查报告验证通过，TR-1/2/3 已由 fresh 复审确认 resolved 并原子关闭账本；52 路径 scoped diff --check、三份测试文件及 CLI 的 node --check、任务全图 validate 通过。Self Assessment 与当前观察一致，无需改写。未运行单元/项目测试、全新安装或 Agent 行为回放。
```

## 范围

```
实施已获用户明确授权（“begin do optimization”），在原记录继续，不新建任务。范围为 Task 核心入口精简与英文统一、独立 task-execute、topic 改名 task-topic、移除 task-maintenance 和 Task 中的旧 Memory 介绍，并同步直接消费者、发现与校验。保留现有授权、暂停恢复、审查与证据门禁。Memory 运行时、服务、配置、schema 和记忆数据以及其他未提交工作不属于本次修改范围。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Task 主技能及其执行所需说明统一为英文。"
  },
  {
    "id": "t2",
    "description": "主技能只保留 CSL Agent Kit Task 系统的核心概念和必要技能选择信息，Agent 按操作场景读取其他独立 Skill 的详细规范，不弱化现有授权、恢复、审查及验证保障。"
  },
  {
    "id": "t3",
    "description": "以可复现长度统计、规则归属映射及检查结果证明精简效果和引用完整性。"
  },
  {
    "id": "t4",
    "description": "topic Skill 使用 task-topic 名称和目录，必要活动发现、加载及链接同步更新。"
  },
  {
    "id": "t5",
    "description": "task-maintenance 技能包及活动发现、分发、文档和调用引用移除，历史任务与报告保持原状。"
  },
  {
    "id": "t6",
    "description": "重构后的 Task 说明不包含旧 Memory 系统介绍，现有 Memory 运行时、服务、配置和记忆数据保持原状，重写另行处理。"
  }
]
```
