---
legacy: true
task_id: memory-temporal-corrections
proposal_id: layered-memory-system
reason: historical
source_sha256: aff4cf5cea408a92d01c5994157720f85e5531bbb340db04bf30cde70a036301
---

# 优化记忆时间范围与纠正语义并验证泛化

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 01:16)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-temporal-corrections/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-temporal-corrections/original.md)

```
# 优化记忆时间范围与纠正语义并验证泛化

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 01:16) |
| Artifacts | [Artifacts](../artifacts/memory-temporal-corrections/) |
| Kind | Task |

## Plan

先冻结回归和新场景的评估设计与旧版本，再调整 Agent 的时间与纠正判断、逐条来源校验。运行冻结版本的真实模型配对实验，分别披露结果与限制。

## Execution Log

### 001 — 冻结与隔离验证

回归 24 段，留出 18 段，设计文件 SHA-256 分别为 b9655022ebc949fb5ebbf62f68df41b0984f368c56d67c8766460743ff03128d 和 149211a84ebe46b95c6b5e5c113f3bd2ad539512f4a4f8d1c55b50e9a83ff0ee。原提示和提交层按第 5 轮指纹验证，运行前固定两版。双 SDK 隔离、双 SQLite 形成对照、第 5 轮复算和检索标签回归通过。

### 002 — 对照与自检

84 会话均完成。回归整段 23→24/24。留出自动评分 14→18/18，第 8 例旧版英文同义漏判，语义复核 15→18/18。均无观察到的误写、权限告警或整段退化，留出新版 P95 增至 36.375 秒。两组离线复算、历史复算、专题和 92 个链接通过。

## Task Summary

时间范围判断、纠正对象区分、补充来源校验、隔离验证与第 6 轮报告已交付。没有对留出结果调优。未启用真实项目或运行全仓测试。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 沿用 Core 与原有审批，新增可选补充引文和持续性门槛 | 历史复算需要冻结副本 |
| Stability | A | 双 SDK、双 SQLite、84 次配对观测 | 模型有波动，留出尾延迟退化 |
| Completeness | A | 回归、留出、逐项引文与误判披露 | 单轮、同一批对话，非独立盲测 |

## Target
- [x] T1: 优化临时例外、最终决定、纠正对象与逐条证据，分别报告回归和新留出集的真实模型对照、代价与退化，保持授权及隔离。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 时间范围、纠正、证据与形成评估
- Mode: implementation

## Result

- T1: 84 次配对会话，回归 24/24，留出 18/18，语义修正后新增三例。尾延迟局限和双 SDK、双 SQLite 验证见日志 002 与第 6 轮报告。
- Review gate: Skipped — [no-subagent] Pi 无独立子代理调度，MCP 搜索无结果。仅自动 R2，无显式审查义务。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 模型候选的持久化和授权边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-temporal-corrections/evidence/43adecd5a9d0da4538adf862e2fb82848c33ce144355f3acf94f67adc8d05f4d.json#43adecd5a9d0da4538adf862e2fb82848c33ce144355f3acf94f67adc8d05f4d
- Evidence: 日志 001–002 和第 6 轮报告。
- Task fingerprint: 14fcd6514cc592592d3f728422e48525f272a73b0920321439c23b4b6d2a2359

## Verification

- Passed: 两组锁与离线复算通过，双 SDK、双 SQLite、检索标签及 92 链接通过。自评维持，未运行全仓测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "优化临时例外、最终决定、纠正对象与逐条证据，分别报告回归和新留出集的真实模型对照、代价与退化，保持授权及隔离。"
  }
]
```
