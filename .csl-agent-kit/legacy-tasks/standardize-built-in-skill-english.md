---
legacy: true
task_id: standardize-built-in-skill-english
reason: historical
source_sha256: 06885b0345e93b5bd6c34ac2c9dbde650f69b5f2e9db532f2685b973d34c35e5
---

# 将所有内置技能统一为简洁清晰的英文

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 21:18)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/standardize-built-in-skill-english/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/standardize-built-in-skill-english/original.md)

```
# 将所有内置技能统一为简洁清晰的英文

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 21:18) |
| Artifacts | [Artifacts](../artifacts/standardize-built-in-skill-english/) |
| Kind | Task |

## Scope

统一当前仓库 skills/dev、skills/domain、skills/meta 下所有活动内置技能及其自有运行规范。覆盖 SKILL.md、Agent 元数据、运行参考、内置 SOP/范本与模型提示词；包括 Task 共用的规范依赖，不能只处理主文件或 Task/Agent 前缀。以当前发现入口为准，目前发现31个内置技能；不将数量写为用户验收阈值。

这是新的实施结果，保持上轮只读审计与此前 Task 重构、目录改名任务的完成记录不变。归档/删除技能、第三方原文、仓库外安装副本和用户数据不属于拟修改范围。语言测试输入、精确原文引用及必要业务值需保持原值并逐项说明；周围运行说明仍统一英文。不以语言统一为由改 API、数据格式、服务配置、工作流或用户回复语言。

## Plan

1. 冻结当前完整产物、并行范围与检查证据，按 R2 执行 fresh 只读 task-review。
2. 对照实际文件处理已确认问题，必要时刷新证据并继续独立复核；保留当前授权和范围。
3. 复核最终内容身份、剩余中文例外及验证限制，完成当前任务并交付。

## Decisions

1. 用户将范围从 Task/Agent 审计纠正为全部内置技能，要求英文句子简洁、容易理解；当前请求是实施语言统一，不再只给审计清单。
2. 使用短句、常用动词、主动语态和一致术语；一条指令尽量只表达一个动作。为简短删掉必要条件或安全要求不符合目标。
3. 项目既有短英文规范可保留，不进行无意义同义改写；需要同步其中文必读依赖与说明。
4. 随包内置范围为当前 skills/；不改项目本地技能或第三方技能。用户已对上一条完整 Task Target 回答 yes，并追加查找项目中适用 SOP 的要求；这作为当前实施中的规范定位，不取代原实施结果。
5. 已查有效 SOP 摘要：当前没有项目级独立 SOP 目录；内置 asd-ste100-writing、code-style、concept-metro 均可发现。本次写作适用 asd-ste100-writing，Concept Metro 不用于本次文件维护。AGENTS.md 另要求改动技能运行 Skill Quality；SOP/Hook 还要核对原有结构及 SOP YAML/章节一致性。

## Execution Log

### 001 — 新实施目标与范围定位

已创建、激活并真实 focus 本任务。用户要求明确扩大到所有内置技能；已读取当前 Task 路由/执行说明、Skill Quality 和英文写作 SOP，使用文件名清单定位三个内置分类，目前31份 SKILL.md。原审计事实可作线索，后续实施仍重新读实际文件及依赖。当前仅有任务生命周期写入和最小定位，未开始改写技能正文或源代码；完整实施目标尚待用户核对。

### 002 — 用户核对与 SOP 定位

用户已明确接受完整实施目标，同时要求查找项目 SOP。保持本任务 In Progress 并重新绑定实际 focus，未启动新的任务或再次请求同范围授权。已运行内置 SOP 摘要发现脚本，项目 `.csl-agent-kit/sops` 不存在；有效列表包含三份仓库内置 SOP 和用户级 SOP。按适用条件采用内置 ASD-STE100 写作规范的短句、主动语态、条件先行、保留数值/否定/强度等要求；不声称完整 STE 合规。SOP 自身及中文必读参考在当前翻译范围内，外部用户 SOP 不修改。

已将当时 skills/ 与 tests/ 共193份实际文件及 SHA256 保存到本机基线 `/var/folders/lr/zrjft2s57_38p9t1ctj4_57m0000gn/T/skill-english-before-stb7jdt0`，并记录在任务 evidence/baseline.json。工作区已有大量其他任务改动，后续只对实际基线做本次差异，不将完整 git diff 当作本任务改动。

### 003 — 首批开发类规范已英文化

已翻译 code-inline-review 与 commit-guard 的主文件和两份参考说明，并将 brainstorming 的中文存储过渡说明改为英文。保留显式启用、部分暂存、原始字节、暂存扫描范围、根目录豁免、失败阻断与宿主覆盖边界；没有改动检查器代码。TLDR 的中文命中是必要的语言匹配词，后续作为明确例外保留。接下来处理 Memory/迁移等长规范，按原条款逐项保留数值、旧格式只读、来源/历史禁止和并发条件。

### 004 — Memory、迁移与 SOP 参考已改写

已将 Memory 主契约、记录提示词中的中文段落、迁移主文件及三份迁移参考改为英文；补齐 Hooks、Rules、Archive 的中文运行段和 Hooks 元数据。Guard 必读工具契约及两份 SOP 范本、Swift 风格参考也已英文化。保留 Memory 固定中文 title/summary 为明确数据例外，保护 store/service 协议值、作用域、时间窗口、锁、并发与升级边界。迁移清单仍按原规范生成中文；这类输出不等同 Skill 指令语言。

已发现另一个活动任务正在实现 Guard 会话自改职责，当前只读检查其范围；不修改该任务或相关运行逻辑。本次仅翻译当前 guard_manage 契约，后续快照检查若出现同文件漂移，需读取并保留并行变更后重核。Reviewer 配置解析成功，后续使用 fresh 只读复核，不创建 worktree。

### 005 — 剩余业务规范与首轮质量检查

已完成三份内置 SOP、Agent SOP 主文件中文段、云效主说明/守护说明/任务创建流程的英文改写；普通 MR manifest 示例改为英文。云效已观察到的 API 请求/响应保留原中文业务值和固定枚举，保留禁止重放、凭据与负责人核验边界。Concept Metro 保留原四个中文输出标题作为展示值，其操作规范与关系区分均改为英文。Task Review 的一处长句拆为短句，条件保持。

首轮全量 Skill Quality 报告32个发现包，其中云效出现14条路由误判：英文 description 未命中原语义配置中的 canonical phrases，导致启用多余 fallback 概念。已仅调整英文 description 显式包含 task 与 MR 的原概念短语，不改夹具/权重/阈值；单包重新检查29例零误判、零失败。其他包首轮没有质量失败，最终冻结后仍需全量重核。代码中的中文搜索显示剩余为诊断/输出、实际语言匹配数据与生成的用户文档；没有新增执行逻辑或服务操作。

### 006 — 自查通过与并行范围拆分

当前语言核查覆盖31个内置技能、94份自有操作文本；去除已核实的文字常量/原始样例后未发现中文操作说明。五个文件仍有必要中文值，已逐项写入 language-audit.json。33份实际执行脚本与本次基线逐字节一致。五份 SOP/范本的 YAML 头与原文一致、章节序号完整；Hook 除 description 外字段一致。103个本地链接/锚点无失败，业务示例仅改诊断/注释文本且 node --check 通过，未执行业务示例。

并行工作新增了 agent-guard 主文件的职责对话说明，并在同一工具契约追加 Direct Responsibility Updates in Guard Chat 节。本任务未编辑前者；后者是混合归属文件。现已把本任务30份改动与两组并行内容分别保存为 task-owned.patch、parallel-changes.patch 和 changed-scope.json，保留并行段落，不归入本任务功能实现。后续复核/快照覆盖实际完整文件，不能只看本任务投影。

全量 Skill Quality 发现32包（31个内置包和一个未改动的项目本地包），无失败。13包有体积警告；基线比较确认云效和 agent-migration 两包在本轮新增此类警告。接受原因是原要求完整翻译后字符估算增大，不能为预算删掉必要的授权/迁移/失败处理条款；这些数字是字符估算，不是模型精确分词。又对少数既有英文长句作了短句拆分，最终冻结前将刷新受影响检查。

静态阅读发现旧 Memory 测试仍描述8000词等历史契约，已在本次中文基线中不匹配；本次不修改这类历史断言，不把静态门禁说成项目测试或 CI 已通过。未运行单元测试、项目测试、Agent 回放、服务重启或安装更新。

### 007 — 提交独立复核前的结果整理

已继续拆分少数超过清晰表达所需长度的英文句子，保留对条件分支与主体的明确引用，并保留当前仍有效的契约断言短语，不改测试输入或断言。Memory 增加说明：英文技能指令不指定知识与用户输出语言；遵循已有语言规则，与原配套提示词一致。最新全量质量检查仍为19包通过、13包仅警告、0失败；无新增失败。

五份 SOP/范本结构、Hook 非说明字段、样例代码与 JSON、生产脚本保真、链接/锚点和全部操作文本语言核查均已有实际观察。新英文说明中未保留普通中文操作段落；非英文例外明确分为真实语言输入、既有展示标题、固定 Memory 值及历史业务原文。未声称完整 STE 合规或真实 Agent 行为一致。接下来冻结当前文件与证据，按 R2 进行 fresh 只读 task-review。

### 008 — 补齐脚本中的真实模型指令

更正005中对脚本中文的过宽分类：read-agent-memory.js 除诊断外还直接注入中文 Memory 指令，属于当前模型提示词范围。现已翻译正常与失败分支的两段输出模板；保留 index 序列化、插值、作用域、调用、条件及异常流程。没有运行 Hook，因此未初始化或升级用户数据。将以逐字节骨架/插值对比与 node --check 验证，只改提示文字。

当前本任务拥有31个文件的文字改动：30份说明/元数据和一个 Hook 提示模板。33个生产脚本中32份仍完全相同，唯一变化是上述模板文字；此前“全部脚本字节一致”的观察由此条更新。运行逻辑、Memory服务/格式/数据、第三方、测试与并行 Guard 代码均不在本次改动中。已将这处发现纳入复核范围，避免只查 Markdown 而漏掉真实提示词。

### 009 — 内容快照命令超时与恢复

首次将整个 skills/、全部测试及证据目录交给托管 snapshot 时超过30秒工具期限。只读核对确认没有快照落盘，也无遗留 csl-tasks snapshot 进程；任务仍在 In Progress，未启动 Reviewer，未将不完整快照作为证据。改用同一 CLI，明确列出全部操作规范、改动前版本、必要提示生产者/调用者、相关测试源与检查证据；仍覆盖31个技能与完整实际混合文件，不以整个目录替代审查范围，也不降低 R2。后续命令给出60秒上限，分步保存与核对。

### 010 — 核对并恢复废弃的任务锁

后续 sync 被共享任务锁阻挡。已读取 owner.json，核对 owner PID 99269 不存在，且没有运行中的 snapshot；workspace validate 在锁恢复前通过。保留原始 owner 元数据到 abandoned-task-lock.json，再复查目录 inode、内容、PID 与仅有 owner.json 的结构，精确删除该废弃文件及空锁目录。没有停止任何活跃进程或修改其他任务。此前超时命令没有形成有效快照，仍以新生成并校验的内容身份为准。

### 011 — 首轮复核与 TR-1 修正

已按原始返回字节保存独立只读首轮反馈为 reviews/round-01.md。Reviewer 报告完整分页检查2167行本任务差异，另外读取原始要求、Memory前后版本、Hook和Guard完整混合文件，再查看作者证据；工具没有Shell或写入权限。fresh会话仍带共享历史摘要，未当作完全盲审；未独立运行哈希/质量等命令的限制已原样保存。

owner 直接对照基线和当前文件，确认 TR-1：原文“允许零修改”误译成“No change is valid.”，确实反转维护规则。已返回 In Progress，仅把该句改为“A maintenance batch may make no changes.”，保留其他内容。先前关于完整语义保真的宽泛结论不能由纯英文/语法门禁证明；本轮以逐句比对和后续独立复核重新核实。未运行Memory Hook、服务、测试或用户数据写入。

刷新受影响包质量、语言清单/范围hash、差异和体积估算，并重新固定快照。TR-1 暂留 ledger，no-progress=0；由下一轮fresh Reviewer按实际证据判断resolved/progress/no progress，不由作者单独移除。

### 012 — 第二轮反馈、TR-1关闭与TR-2修正

已按原始字节保存第二轮独立反馈至 reviews/round-02.md。该轮完整分页阅读差异、31份当前改动文件并读真实基线，确认TR-1 resolved；owner核对当前零修改许可仍为该修正文案，并据此关闭TR-1活动项，保留历史报告。

第二轮新增TR-2：把原文“可仅在内存中构造输入”写成“Input may be built only in memory.”，容易把可选方式改成排他限制。owner对照原始中文、同文档--input文件路径及实际bin/memory/cli.js的upgrade输入分支，确认问题。仅将该句改成“For programmatic calls, you can also build the input entirely in memory.”；现有文件输入路径、禁止保留历史/恢复输入的边界及执行代码均保持。相关CLI只读查看，未运行迁移或接触知识数据。

额外复查本任务其他 may/can 与 only 并置的条款，仅余Task历史快照迁移映射限制一处；原文明确写“只有...”，当前排他限定正确，无需改写。该定向复查不称为对全部语义的穷举证明。刷新迁移包质量、范围hash/差异、ledger和完整下一轮要求；TR-2初次no-progress=0，next finding3。下一轮仍完整审查，不限于单句。

## Task Summary

**Brainstorming**：[brainstorming](../../../skills/dev/brainstorming/) 将中文存储过渡说明改成英文，并拆分保存设计文档的长句。

**临时源码审查说明**：[code-inline-review](../../../skills/dev/code-inline-review/) 将主流程、格式和样例改为英文，保留显式启用、源码边界、预览清理和部分暂存要求。

**提交保护规范**：[commit-guard](../../../skills/dev/commit-guard/) 将主说明与保护边界改成英文，保留扫描范围、根目录豁免、失败阻断及真实宿主限制。

**云效技能**：[yunxiao](../../../skills/domain/yunxiao/) 统一主文件、任务创建、守护流程和 manifest 示例语言；保留原始 API 引用与枚举，英文简介维持原路由概念。

**Guard 工具契约**：[agent-guard](../../../skills/meta/agent-guard/) 本任务只翻译现有 guard_manage 工具契约；并行追加的直接聊天职责更新段和主文件说明保持原样，未归为本任务功能实现。

**Hooks 说明**：[agent-hooks](../../../skills/meta/agent-hooks/) 翻译中文规范、Agent 简介、Hook description 和 Memory 注入提示模板，并拆分英文长句。其余 Hook 配置字段与脚本执行逻辑保持原样。

**Memory 指令**：[agent-memory](../../../skills/meta/agent-memory/) 将完整操作契约与记录提示词中的中文段改成英文，保留固定中文元数据和原有语言规则，不改 Memory 运行时或知识数据。

**迁移规范**：[agent-migration](../../../skills/meta/agent-migration/) 将主文件、Memory/Task 迁移及统一存储规范改成英文，同步英文锚点，保留分支授权、数据保真和恢复差异。

**Rules 说明**：[agent-rules](../../../skills/meta/agent-rules/) 将存储与迁移约束改成英文，保留单根读取和禁止双写要求。

**SOP 说明与范本**：[agent-sops](../../../skills/meta/agent-sops/) 将主文件中文段、三份内置 SOP、Swift 参考和两份范本英文化，保留 YAML 与步骤结构、匹配词和既有输出标题。

**逐字归档说明**：[archive](../../../skills/meta/archive/) 将存储过渡说明改成英文，保持原文逐字归档和实际 Task 根一致。

**审查操作说明**：[task-review](../../../skills/meta/task-review/) 拆分较长的英文权限、证据和故障分支句子，保留只读反馈、fresh 隔离及 owner 独占状态写入。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 仅修改31个现有文件的文字，包括一个 Hook 的模型提示模板；无新增执行逻辑、替代技能或运行抽象。按短句和常用动词改写，保留必要条件。见 task-owned.patch 与 changed-scope.json。 | 没有作完整 STE 合规认证，也不把字符估算当精确分词。 |
| 稳定性 | A | 已对照原文保留核心职责/授权/数值与失败边界；SOP YAML/Hook关键字段相同；本地引用及全部质量门禁无失败。已直接修正并对照原文核实TR-1零修改许可，第二轮独立确认resolved；TR-2内存输入可选方式已修正并核对现有CLI文件入口；32个脚本字节不变；唯一改动脚本的模板外字节及插值相同，语法检查通过。 | 未运行测试或 Agent 回放；13包体积警告中两包为本轮新增。模型真实执行与安装/缓存刷新未验证；仍需独立语义复核。 |
| 完整性 | S | 31个内置技能及94份自有操作文本已核查，中文操作段已改写；五份数据/引用例外明确列出，SOP要求已找到并应用。 | 包外产品文档、第三方原文、历史与用户数据不在改写范围。Guard并行段落已单列并保留，不作为本任务实现。 |

## Target
- [x] T1: 当前仓库所有活动内置技能的主文件、Agent 元数据、运行参考、内置 SOP 与模型提示词均使用简洁、清楚的英文。
- [x] T2: 保留原有职责、触发条件、授权与安全边界、审查和完成要求、数值、命令及接口含义，不因翻译或精简改变行为。
- [x] T3: 完成逐包语言与含义核对、必要静态检查和受影响技能质量检查，列明因语言测试或原文引用需要保留的非英文内容；不改历史任务、用户数据及无关工作。

## Result

- T1: 当前31个内置技能的94份自有操作文本已按清单扫描和上下文核对，普通中文操作段已英文化；真实 Memory Hook 模型模板也已翻译。保留五份必要字面量/原文例外及本来已英文的提示词和规范。见 language-audit.json、memory-hook-prompt-check.json 及 task-owned.patch；不宣称所有外部源资料或用户数据都为英文。
- T3: 已找到适用的内置ASD-STE100写作SOP并应用短句/主动语态/条件保真指导，项目没有独立SOP目录。全量Skill Quality32包零失败、13包体积警告（两包本轮新增并已披露），本地91份Markdown的103个引用零失败，五份SOP/范本结构与Hook关键配置核对通过，六个JSON样例含嵌套config可解析，样例/提示脚本语法检查通过，scoped diff --check通过。未运行单元/项目测试、Agent回放或安装刷新，不声称CI恢复；历史、第三方、用户数据及并行实现未归入本任务改动。
- T2: 第二轮独立确认TR-1 resolved，owner复查保持。已核实并修正TR-2：程序调用可以额外选择完全在内存中构造输入，不排除--input JSON文件；与原中文及实际CLI upgrade分支一致。translation-correction-02.json证明相对第二轮只改这一句；31文件范围内其余内容hash不变，执行代码、接口、服务和知识数据未改。语言/范围/差异与迁移包质量已刷新，历史两轮报告保留；不把静态通过等同全部语义已保证，待第三轮fresh独立反馈。
- Review gate: Passed — 第三轮fresh只读独立Reviewer（run 0d44b9ca-1d1e-429b-9cea-53da7875c9c8）报告无新问题、无Target阻断缺口，明确TR-1/TR-2 resolved；原始反馈已注册reviews/round-03.md，SHA256 4fe946c60ef866f9b88caef50d98a9b0021e9d2df9ba172c4fe5cf92076a90d6。owner直接核对两处原文/现文、文件输入CLI，31当前/前版本hash、94操作文本hash及32不变脚本/一个模板文字脚本均符合当前证据；三轮保存反馈与源输出尾部逐字节相同。check-evidence已验证当前168文件快照及三报告。复核为fresh而非fork，实际只读工具与完整读取范围见反馈；共享历史摘要和未独立执行作者命令限制保留，不当作盲审或运行行为证明。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 完整英文统一范围不变，含多套授权/迁移/审查规范与一个提示模板；TR-2仅文案修正仍需fresh完整复核，前轮不得替代当前语义验证。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/d7a25c85f98ac5df355462fa48288ba1af0a81e2c8e6b5f5b3abccaafa27672e.json#d7a25c85f98ac5df355462fa48288ba1af0a81e2c8e6b5f5b3abccaafa27672e
- Evidence: 当前Result、自查/自评、review-requirements-03.md和31文件范围/差异已刷新。TR-1独立resolved保留；TR-2原文/错译/修正句与CLI入口和单句SHA见translation-correction-02.json，迁移包最新质量无失败。额外may/can+only定向核对一项与原文只有一致。保留全部静态/模型行为限制，未测试或执行迁移。
- Task fingerprint: 126df355b580ab95302270b0c473873d97ffff1f193c6c94ceb4019ba605c992
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/standardize-built-in-skill-english/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/1dbab719316e8f03c985c1c4cd74b0b43c2598e6e8c9c3c89f2a7a5c4722351b.json#1dbab719316e8f03c985c1c4cd74b0b43c2598e6e8c9c3c89f2a7a5c4722351b | findings | 952ad726801011f508336de3706226fa3fcb07b3b4bcadc164aa0c8452124e7c |
| 02 | [Round 02](../artifacts/standardize-built-in-skill-english/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61.json#e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61 | findings | 3cabf333ac7c24fddfb5c33058b23f18b46924e42e7e05f3c44eb075a430d467 |
| 03 | [Round 03](../artifacts/standardize-built-in-skill-english/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/d7a25c85f98ac5df355462fa48288ba1af0a81e2c8e6b5f5b3abccaafa27672e.json#d7a25c85f98ac5df355462fa48288ba1af0a81e2c8e6b5f5b3abccaafa27672e | no blocking findings | 4fe946c60ef866f9b88caef50d98a9b0021e9d2df9ba172c4fe5cf92076a90d6 |

## Verification

- Passed: 最终核验在Passed审查门禁写入后执行：check-evidence验证当前168文件托管快照，三份登记报告路径/头/摘要及身份对应，check有效；owner另核31当前文件与31原始副本SHA、94操作文本SHA及32脚本不变/1提示模板脚本状态，三轮反馈均与原返回内容逐字节一致，scoped git diff --check通过。最终质量19 pass/13 warning/0 failure（32发现包含一个非目标本地包），13体积警告及两个新增来源保留。第三轮fresh实际只读反馈无新问题/Target阻断缺口，TR-1/TR-2独立resolved且owner复查修正文案及CLI入口保持，ledger原子关闭。最终观察仍支持原三维自评，无需改等级；所需独立语义检查已完成。未运行单元/项目测试、真实Agent回放、Hook/业务/迁移/服务操作、安装缓存刷新或完整STE认证；不宣称运行行为保证或CI恢复。本任务仅文字/提示模板，运行逻辑、配置、知识数据及并行实现未改。
```

## 范围

```
统一当前仓库 skills/dev、skills/domain、skills/meta 下所有活动内置技能及其自有运行规范。覆盖 SKILL.md、Agent 元数据、运行参考、内置 SOP/范本与模型提示词；包括 Task 共用的规范依赖，不能只处理主文件或 Task/Agent 前缀。以当前发现入口为准，目前发现31个内置技能；不将数量写为用户验收阈值。
这是新的实施结果，保持上轮只读审计与此前 Task 重构、目录改名任务的完成记录不变。归档/删除技能、第三方原文、仓库外安装副本和用户数据不属于拟修改范围。语言测试输入、精确原文引用及必要业务值需保持原值并逐项说明；周围运行说明仍统一英文。不以语言统一为由改 API、数据格式、服务配置、工作流或用户回复语言。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当前仓库所有活动内置技能的主文件、Agent 元数据、运行参考、内置 SOP 与模型提示词均使用简洁、清楚的英文。"
  },
  {
    "id": "t2",
    "description": "保留原有职责、触发条件、授权与安全边界、审查和完成要求、数值、命令及接口含义，不因翻译或精简改变行为。"
  },
  {
    "id": "t3",
    "description": "完成逐包语言与含义核对、必要静态检查和受影响技能质量检查，列明因语言测试或原文引用需要保留的非英文内容；不改历史任务、用户数据及无关工作。"
  }
]
```
