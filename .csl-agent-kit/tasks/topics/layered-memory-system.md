# 用户级与项目级分层记忆系统

- Schema: topic/v1
- Id: layered-memory-system
- State: Active
- Revision: 81b620d4faf74dcc58ba1ff7a7de6aa01c0d2305a47111c647f25b1a06e8158e

## Scope

维护 CSL Agent Kit 用户级与项目级分层 Memory 系统的共享设计。首版自动接入 Pi；存储、统一 CLI、派生索引、独立后台维护、审批审计、恢复和旧 Context/Lessons 一次性迁移均在设计范围内。Topic 本身不授权实施、服务激活、真实数据迁移、删除、发布或修改用户级记忆。

## Spec Context

### 规范基线

详细设计作为 Resources 中的 normative 文件固定摘要；其中第1—12章及第14章需求映射表达目标契约，第13章只提供注明来源的历史证据与待验收边界，不构成运行完成证明。后续实现或审查任务应显式关联并采用当前规格；仅列为 history 的任务保持原记录和原有授权。

### 共同要求

- MEM-01—MEM-08：user/project 两级存储，完全替代旧 Context/Lessons；按作用域隔离，v2 使用本地 SQLite 主库和项目身份标记；格式版本、四类元数据、revision/hash 条件写入；用户级明确授权、项目级有据自动维护；维护当前有效知识。
- MEM-09—MEM-12：稳定回复后异步投递可见增量；按需独立后台服务；Memory 独立模型配置优先，否则使用 Pi 保存的默认模型；两级索引和自主按需读取，不等待维护队列、不静默截断。
- MEM-13—MEM-16：保留理由、差异与恢复能力，不因近期未用删除知识；本地 Web 和 CLI 提供审计、提案审批与恢复；故障不默认阻断主任务；v2 的知识、实体、证据及关系版本由 SQLite 权威保存，索引可重建。

全部16项要求及对应验收条件见详细设计第14章。Topic Active 只表示持续维护，不表示实现或验收完成。

### v2 统一记忆图

详细设计第 4.5—4.8、5.1、6.5 节及第 14 章补充验收约束 v2。v1 文件协议仅适用于旧方案，不要求双写。历史评估分数不等于已合并或已通过生产验收。

## Decisions

- 不设置 Core/Normal；fact/preference/experience/reference 仅是元数据，不改变权限或硬性排除相关检索。
- 用户级变更及项目知识提升须展示确定内容和理由并取得明确授权；项目级维护需来源、审计及恢复能力。授权协议不是操作系统沙箱。
- Memory 模型覆盖优先，否则使用 Pi 用户级保存的默认 provider/model；不跟随前台临时切换，不静默换模型。
- 原有知识的准确导入、旧消费者退出、旧文件处置和服务激活是分离的行动边界；批准导入不等于批准删除或激活。
- 当前整理只建立设计与导航，不变更产品行为；故障验证、消费者切换、UI验收等后续事项由实施任务承担，不因本文落盘而视为完成。
- 采用 Plan E。每条事实边必填内置谓词，先用源与目标角色及限定条件，只有仍缺关键动作时才增加 customPredicate，默认 null。证据不足时不强造边。
- 统一实体 ID、独立证据、知识修订与关系版本关联。Knowledge 保留原有生命周期和可选有效期，仅事实边具有完整双时态。新词不自动获得替代权限。
- 前台以 Hybrid Top 15 Full 为基线，知识和事实独立召回并共享预算。后台隔离模型只读和提议，Core 校验并提交。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |
| [分层 Memory 系统详细设计](<layered-memory-system/resources/detailed-design.md>) | normative | 16项需求、v2 统一图与按需扩展谓词、授权、迁移及验收边界 | 59b7f41f40a8d97ed63681aec953ded79b5034a41afe42aa54de2c591c7bba10 |
| [Memory v2 优化目标与评估提案](<layered-memory-system/resources/memory-v2-goals.md>) | reference | 对照实测基线、建议门槛、评估扩展及向量与图谱接口边界 | - |
| [Memory v2 优化实施报告](<layered-memory-system/resources/memory-v2-implementation.md>) | reference | 按轮次记录问题、实现步骤、源码入口、性能排查、实测对照与复现方法 | - |
| [记忆系统的三个核心问题（回复原文）](<../conversations/2026-12-14-2209-%E8%AE%B0%E5%BF%86%E7%B3%BB%E7%BB%9F%E7%9A%84%E4%B8%89%E4%B8%AA%E6%A0%B8%E5%BF%83%E9%97%AE%E9%A2%98.md>) | reference | 记住什么、如何保存、检索什么。历史讨论，仅供参考。 | - |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [编写 Memory 系统详细设计](<../tasks/write-memory-system-design.md>) | member | self:write-memory-system-design | 整理共享详细设计、16项需求映射及导航 | local |
| [设计用户级与项目级分层记忆系统](<../tasks/plan-layered-memory-system.md>) | history | self:plan-layered-memory-system | 原16项需求、已确认决策及实施证据来源；仅历史引用，不改变任务绑定或进度 | local |
| [比较分层 Agent 记忆技术栈](<../tasks/compare-layered-agent-memory-stacks.md>) | member | self:compare-layered-agent-memory-stacks | 比较技术路线并形成架构选型依据 | local |
| [将记忆优化目标分析归档到分层记忆专题](<../tasks/record-memory-goals.md>) | member | self:record-memory-goals | 归档 Memory v2 优化目标与评估提案 | local |
| [向分层记忆设计专题归档 Memory v2 优化实施报告](<../tasks/memory-v2-implementation-report.md>) | member | self:memory-v2-implementation-report | 记录 Memory v2 实现、评估与审阅路径 | local |
| [将记忆系统三个核心问题的原文归档至设计专题](<../tasks/archive-memory-three-questions.md>) | member | self:archive-memory-three-questions | 登记记忆系统三个核心问题的逐字回复 | local |
| [围绕记忆形成、保存与按需检索重构 Agent Memory](<../tasks/refactor-memory-formation-retrieval.md>) | member | self:refactor-memory-formation-retrieval | 按三个问题重构形成、存储与按需检索，补充实施报告 | local |
| [由隔离的 Memory Agent 异步形成长期记忆](<../tasks/isolate-memory-formation.md>) | member | self:isolate-memory-formation | Pi 独立记忆形成与恢复 | local |
| [评估并优化真实模型的记忆形成质量](<../tasks/memory-formation-evaluation.md>) | member | self:memory-formation-evaluation | 第 4 轮真实模型评估及优化 | local |
| [扩展记忆形成场景并独立评估泛化能力](<../tasks/memory-formation-robustness.md>) | member | self:memory-formation-robustness | 按场景留出，配对比较冻结提示 | local |
| [优化记忆时间范围与纠正语义并验证泛化](<../tasks/memory-temporal-corrections.md>) | member | self:memory-temporal-corrections | 第 6 轮优化与配对验证 | local |
| [优化记忆检索质量与上下文效率](<../tasks/memory-retrieval-quality.md>) | member | self:memory-retrieval-quality | 第 7 轮检索优化 | local |
| [实现 FTS5 与向量混合检索及重排](<../tasks/memory-hybrid-search.md>) | member | self:memory-hybrid-search | 第 8 轮混合检索评估 | local |
| [对照四种记忆选择方案的任务效果与成本](<../tasks/memory-selection-comparison.md>) | member | self:memory-selection-comparison | 四组对照，决策前验证 | local |
| [记录方案 C 的依据并默认向主 Agent 提供混合检索前十五条正文](<../tasks/memory-full-fifteen.md>) | member | self:memory-full-fifteen | 记录并实施 C | local |
| [按记忆变化增量同步已授权的本地向量索引](<../tasks/memory-incremental-index.md>) | member | self:memory-incremental-index | 增量同步 | local |
| [本地嵌入服务的按需启动、共享、回收与恢复](<../tasks/memory-embedding-lifecycle.md>) | member | self:memory-embedding-lifecycle | 按需启动和复用 | local |
| [第 12 轮：多查询检索与多来源任务评估](<../tasks/memory-multi-query.md>) | member | self:memory-multi-query | 第12轮对照 | local |
| [第 13 轮：知识图谱与元数据替代评估](<../tasks/memory-graph-benchmark.md>) | member | self:memory-graph-benchmark | 验证图谱建模及替代元数据可行性 | local |
| [第 14 轮：SQLite 属性图与派生图对照](<../tasks/memory-sqlite-lpg.md>) | member | self:memory-sqlite-lpg | 比较 SQLite 原生 LPG 与派生图 | local |
| [第 15 轮：双时态事实关系与检索评估](<../tasks/memory-bitemporal.md>) | member | self:memory-bitemporal | 双时态存储与评估 | local |
| [第 16 轮：自动形成知识和双时态关系](<../tasks/memory-temporal-formation.md>) | member | self:memory-temporal-formation | 自动形成双时态知识 | local |
| [第 17 轮：Memory Agent 标准输出契约与鲁棒性](<../tasks/memory-formation-contract.md>) | member | self:memory-formation-contract | 规范隔离模型输出并验证 | local |
| [第18轮：统一实体与证据、关系双时态检索](<../tasks/memory-unified-graph.md>) | member | self:memory-unified-graph | 实现统一图谱与检索评估 | local |
| [第19轮：合并前端到端记忆学习基准](<../tasks/memory-final-e2e.md>) | member | self:memory-final-e2e | 合并前验证 | local |
| [第20轮：四种谓词与限定条件方案对照](<../tasks/memory-predicate-benchmark.md>) | member | self:memory-predicate-benchmark | 验证通用谓词设计 | local |
| [第21轮：内置优先、仅必要时扩展谓词的基准](<../tasks/memory-optional-predicate.md>) | member | self:memory-optional-predicate | 按需自定义谓词验证 | local |
| [修订分层记忆设计：内置谓词优先与按需扩展](<../tasks/memory-plan-e-design.md>) | member | self:memory-plan-e-design | 落实内置优先和可选扩展关系语义 | local |
| [第22轮：统一记忆图 Plan E 接入与端到端测试](<../tasks/memory-plan-e-e2e.md>) | member | self:memory-plan-e-e2e | 第22轮接入与端到端测试 | local |
