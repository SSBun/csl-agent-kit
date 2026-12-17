# 第18轮：统一实体与证据、关系双时态检索

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-16 12:58) |
| Artifacts | [Artifacts](../artifacts/memory-unified-graph/) |
| Kind | Task |

## Scope

第 18 轮独立实验项目。保留旧 Knowledge 的生命周期、可选有效期、验证时间和修订。只有关系有双时态。统一实体、证据及关联，评估联合检索。无真实迁移或默认切换。

## Plan

复用原 Knowledge 与关系事务，新增统一库、检索和 CLI，冻结同库三组检索与历史检查，另做隔离答题和边界观测。

## Execution Log

### 001 — 实施与自检

T1 证据见专题第18轮和 unified 系列采集。110 条知识、50 个边版本、120 次当前检索、30 次时点查询。来源齐全 29/40、29/40、39/40。事后挑选诊断题每组八次，0/8 与 8/8，不作为总体成功率。分离 Worker 首次完成，独立读取知识和关系共用证据。模拟候选验证回滚、审批与删除，脚本语法、冻结复算、历史12–17轮和260+20链接核对。未运行单元或全仓套件。

### 002 — TR-1 修正与回归

确认未知有效起点的前段丢失，限定前驱身份恢复首次观察下界。新增 5 个时点全部通过。原始结果隔离复算，另冻结修订版回归，齐全题数和时间评分不变，117/120 序列相同，答题仍绑定原始版本。

## Task Summary

新增统一项目库及独立 CLI，复用原 Knowledge 时间设计与模型隔离，当前检索共排、历史检索仅返回关系。保留生产默认。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | B | 复用原存储及检索 API | 实验库需独立入口 |
| 稳定性 | B | 审批、故障回滚、外键及离线验证 | 未覆盖大库并发 |
| 完整性 | B | 冻结检索、时间和答题 | 同作者模板及人工图，索引需显式刷新 |

## Target
- [x] T1: 保留 Knowledge 现有时间设计，仅关系双时态，统一实体、独立证据及知识关系关联，实现联合检索并基准评估和追加中文报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 证据、项目隔离、检索与时间
- Mode: implementation

## Result

- T1: 日志001、002 与专题第18轮，TR-1 五个时间点及三组回归，原始结果隔离复算。
- Review gate: Passed — TR-1 已复现、修正，5项时点通过并获独立复审确认。复审文字计数25，实际清单和反馈文件列表均为24，已按清单验证。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 关系双时态与未知起点修正
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-unified-graph/evidence/d738e3b822ca5d35c733d19c3ce07a04d86c9069706c1560f70c15073603af1f.json#d738e3b822ca5d35c733d19c3ce07a04d86c9069706c1560f70c15073603af1f
- Evidence: 日志001、002及专题第18轮
- Task fingerprint: 96dc488e2f10f94b6d444c7a8d404f27ee2da47413b31780da43da47c1a620d0
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/memory-unified-graph/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-unified-graph/evidence/3bbda9f8005383578a234f9d58f78eccdcb653cb8ab9a110342d09495e800936.json#3bbda9f8005383578a234f9d58f78eccdcb653cb8ab9a110342d09495e800936 | findings | 771730f270feb7c3fd67297c7077753b7357b26467bf67055fe034a44437d68a |
| 02 | [Round 02](../artifacts/memory-unified-graph/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-unified-graph/evidence/d738e3b822ca5d35c733d19c3ce07a04d86c9069706c1560f70c15073603af1f.json#d738e3b822ca5d35c733d19c3ce07a04d86c9069706c1560f70c15073603af1f | no blocking findings | bf62a16c3bfa462b251491004a33157ff2b75747df69bda9c59acb5313ecf650 |

## Verification

- Passed: 边界、时间和修订回归复算与归档一致。24项快照与两份报告验证，267+20链接通过。
