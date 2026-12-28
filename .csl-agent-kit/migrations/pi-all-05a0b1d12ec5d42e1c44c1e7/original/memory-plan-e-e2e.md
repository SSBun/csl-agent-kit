# 第22轮：统一记忆图 Plan E 接入与端到端测试

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-16 17:01) |
| Artifacts | [Artifacts](../artifacts/memory-plan-e-e2e/) |
| Kind | Task |

## Target
- [x] T1: 落实最终设计到记忆形成、持久化、时态、证据、审批和检索，隔离运行端到端测试并报告结果及限制。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: 81b620d4faf74dcc58ba1ff7a7de6aa01c0d2305a47111c647f25b1a06e8158e
- Applies: v2 统一图及验收
- Mode: implementation

## Plan

1. 在普通 Memory Core 接入 Plan E 契约、独立证据、实体与版本化关系，复用原有队列、审批和提交事务。
2. 接入联合查询、时间和作用域检查、向量同步及降级。对隔离样本运行生命周期与真实模型端到端测试。
3. 核对冻结数据、差异、兼容与限制，更新中文实施报告并独立审查。

## Task Summary

**记忆系统** [Memory](../../../bin/memory/) 接入 formation_v2、关系事务、实体和证据、时间过滤、联合检索、名称标注和向量修复。

**端到端评估** [评估目录](../../../evals/memory/) 增加配对采集、离线复算、进程与生命周期验证和冻结结果。

**实施报告** [专题资料](../topics/layered-memory-system/resources/) 追加第 22 轮的观察、失败、修复及限制。

## Execution Log

### 001 — 集成与首次观察

工作区存在大量并行改动。单独保存修改前的 Memory 源码用于历史复现。Node 22、Pi SDK 1.10.0、本地缓存的 Qwen3 嵌入和只读审查均可用。只使用临时数据根。新增 SQLite 关系与证据表，复用写前回调、前台预算和异步队列。模拟提取的生命周期场景通过。冻结中英文新样本后，真实模型对照组出现单汉字查询失败，保留首次结果。

### 002 — 中文检索修正与最终核验

首次对照 3/6 与 5/6。跳过混合查询中无法构成双字索引的单字，补充带证据的更名和别名。冻结同题两臂回归后从空库采集，结果 4/6 与 6/6。模拟宿主触发真实后台进程，双投递仅一个任务，四路检索可见。补充按边读取后重新检查生命周期、恢复、CLI 重放及源码锁复算。新模型成绩只归于各自冻结版本。

### 003 — 专项复核与修正

首轮审查未读完，复核输出带前言，宿主未接受其格式，按未完成登记。逐项复查代码，确认关联时间、中文连续句和单值替代问题，并补同名区分。TR-1 增加证据关联观察时间，TR-2 生成事实中文双字索引，TR-3 限制替代为明确环境的默认数据库或模型配置，TR-4 增加有原句依据的可空实体类型和唯一适用条件引用。生命周期覆盖新增场景。首次编写拒绝用例时夹带错误日期而先触发证据检查，改为真实写入前驱并绑定正确日期后观察到 NON_EXCLUSIVE。重新冻结最终模型契约并从空库执行同题回归，原始分数不改。

### 004 — 查询中途过期

复核返回中三项说明使用数组，宿主未接受。复查后确认 TR-5，改为返回前重新取时和重新校验授权知识。用真实嵌入调用和隔离时钟验证，当前边到期、支持知识到期均拒绝旧结果，指定历史时点仍可读取当时有效关系。首个仅有截止日期的夹具进入待审，改成明确起止时间并断言应用状态后验证。模型评分保持冻结，修正后重放 CLI 与恢复场景。

## Result

- T1: 第22轮报告及三组冻结数据。首次3/6与5/6，修正中文及v3各4/6与6/6。TR-1至5专项、独立进程、跨项目、审批、双时态、回滚、向量恢复及CLI重放通过，19–22六组评分复算一致。TR-5后重跑隔离时钟与CLI，未重新采集模型。未迁移或发布；小样本不能证明泛化。
- Review gate: Passed — 独立复审40文件无阻塞，逐项核实TR-1至5已解决。模型采集版本与时间边界复测分列。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨版本持久化、授权与图查询
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799.json#ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799
- Evidence: TR-1至5专项场景、最终契约回归与源码复算见T1
- Task fingerprint: c6752ceb91db9c4f3eaafad3c610952f53bc24e316ea0d311fa2c33e02a32057
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/memory-plan-e-e2e/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/92c42a8191e015368c33e0aab49b7bc2fa4ce1f13ccf725c7f2418f4c1d5ae97.json#92c42a8191e015368c33e0aab49b7bc2fa4ce1f13ccf725c7f2418f4c1d5ae97 | incomplete | a48847549c8e6f147f76fcaf6f95078af2572b32c1c1879b356d95e3218c0fa5 |
| 02 | [Round 02](../artifacts/memory-plan-e-e2e/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/92c42a8191e015368c33e0aab49b7bc2fa4ce1f13ccf725c7f2418f4c1d5ae97.json#92c42a8191e015368c33e0aab49b7bc2fa4ce1f13ccf725c7f2418f4c1d5ae97 | incomplete | 657822b7929e5f56d44d4935686302003c1042051a0b353de6f92b16b5c02928 |
| 03 | [Round 03](../artifacts/memory-plan-e-e2e/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/5b7decb5e3c618e8028385d0681d170645670b7e579fdb67aed71445d2c4949f.json#5b7decb5e3c618e8028385d0681d170645670b7e579fdb67aed71445d2c4949f | incomplete | 3d36766930ab923a6bbd9e20dce5a795b05632e5aba57e5c282218f90443e42a |
| 04 | [Round 04](../artifacts/memory-plan-e-e2e/reviews/round-04.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799.json#ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799 | incomplete | 860eb2076cb31fc24dc6b80b0d20bef38a79d3950fdf96cf9420d91f1d973fd2 |
| 05 | [Round 05](../artifacts/memory-plan-e-e2e/reviews/round-05.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799.json#ab8dd4f9d979c72f137917dd37f8a5c26c8f7a6c7927416607f815bea4a51799 | no blocking findings | 8cc49225eccfffd021a165d8e66f63debe55ff650e4bfc6c2af380acc7e12ab5 |

## Verification

- Passed: T1 六组复算、双适配器前台、真实SDK、独立Worker及到期边界验证，复审快照通过
