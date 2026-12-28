# 第20轮：四种谓词与限定条件方案对照

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-16 14:27) |
| Artifacts | [Artifacts](../artifacts/memory-predicate-benchmark/) |
| Kind | Task |

## Target
- [x] T1: 同样本评估专用、开放、组合、混合四方案的关系语义、复用、限定、冲突替代、图召回、未来答题与成本，保留复算证据和中文报告，不合并。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 隔离合成对照与审批边界
- Mode: implementation

## Plan

1. 固定四组词表、语义评分、配置冲突和显式替代对照，开发、既有案例与新样本分离。
2. 真实隔离模型抽取，SQLite 两跳检索，独立会话答题，首次观测入档。对照结构语义与携带原句的任务表现。
3. 复算分数、检查逐题证据并追加专题报告。实际独立复核后核验快照。

## Execution Log

- 采用图通道消融，四组共同使用文本证据、已知锚点与临时库。显式替代仅模拟，不改项目数据。
- 开发样本各组均引用两段来源，冻结源码锁 `5743436b9e9b0fc5a5c2a14e7e8fdef3f30e624524ebc976fd80bb70e75504d5`，依次采集回归与正式组。
- 正式 96 次真实会话无失败。各组依次通过 8、16、16、16 题。保留只看谓词词干的原判，另按角色字段诊断其偏差。离线复算、输入摘要、语法与文档链接已核验。

## Task Summary

第20轮图通道对照已记录到专题报告。组合方案以七个词覆盖同样的任务，但依赖角色解释。错误冲突为键碰撞代理，替代是同批模拟，不据此宣称生产通过。未合并、未执行全仓或单元测试。

## Result

- T1: predicates-final.jsonl 96 次正式会话，冻结分数及补充审计逐字节复算。答题8/16、16/16、16/16、16/16；词表3/23/7/11。报告第20轮区分键碰撞模拟、事后分析和生产能力。
- Review gate: Passed — 第02轮完整核对13文件及原始记录，未发现阻断问题
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 四种策略对照涉及语义计分、时间模拟和长尾标注歧义
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-predicate-benchmark/evidence/f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662.json#f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662
- Evidence: 分组复算、审计、语法与链接通过
- Task fingerprint: 64f08178b2f98fe145407403b18c5c481ff866e3e1fa845f1d5dc10a39ac4978

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/memory-predicate-benchmark/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-predicate-benchmark/evidence/f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662.json#f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662 | incomplete | daa8825a967360c29e220d568d5960b736388637dc6859b4151eeb33c8a89fcf |
| 02 | [Round 02](../artifacts/memory-predicate-benchmark/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-predicate-benchmark/evidence/f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662.json#f9159e50a14bb411c18dc72b70d91951f35e29c42691f5fbde752e531ff2b662 | no blocking findings | a187b8535d487d5c30194294d4d1e2f9fb4c966ddd5dae7d5113ac9bebbf7269 |

## Verification

- Passed: 正式分数、审计、角色诊断逐字节一致，语法及288+25链接核对通过，未跑全仓和单元测试。
