---
legacy: true
task_id: memory-formation-evaluation
proposal_id: layered-memory-system
reason: historical
source_sha256: 1ab6d5c4d00bc68361c2c80588d9f9c30655b656b2019bb9795000178855d00c
---

# 评估并优化真实模型的记忆形成质量

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 00:41)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-formation-evaluation/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-formation-evaluation/original.md)

```
# 评估并优化真实模型的记忆形成质量

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 00:41) |
| Artifacts | [Artifacts](../artifacts/memory-formation-evaluation/) |
| Kind | Task |

## Plan

1. 以十类合成对话、每类十个变体建立基线。只允许临时项目和临时主库，真实 SDK 从宿主加载模型。
2. 核查失败、证据与副作用。冻结样本和评分口径，按具体原因优化，再复评。
3. 对照检索、授权与纠正流程，更新专题实施报告，披露局限。

## Execution Log

### 001 — 基线

宿主 Pi 1.10.0，magpie/codex/gpt-6.3-astra。单次临时偏好探测跳过。正式基线保存每项候选、写入、耗时和模型用量，真实项目保持关闭。

### 002 — 英文复评与中文诊断

英文 100 例基线共 40 个候选，20 条数值类型无效，6 条技术修复误判为纠正。明确模型契约后，可执行提案由 14/40 提升至 40/40。中文补充 12 例发现空技术数组，提交层只省略已知维度的空列表后由 3/5 提升至 5/5。详见专题报告第 4 轮。

### 003 — 自检

两组逐项复算无退化，英文复评 20 条自动写入均能取回，另 20 条等待审批。真实模型采用临时数据。双 SDK 隔离评估、双 SQLite 形成对照、原 18 个检索标签、JS 语法、专题与 70 个链接通过。未运行全仓测试，未启用真实项目。

## Task Summary

交付可复现语料、模型采集和离线比较、两项形成优化、逐项观测及第 4 轮报告。英文复评单独衡量提示变更，中文复评覆盖最终提交层。模板分数不可直接外推生产质量。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 调整提示和可选空数组，保留 Core 契约 | 评估需要宿主 SDK 和真实模型 |
| Stability | A | 同样本复算、权限校验、双 SDK 隔离和回归对照 | 每版本单轮，模型会波动 |
| Completeness | A | 形成、审批、复用、耗时用量和失败分析可逐项查证 | 没有生产多轮对话盲测 |

## Target
- [x] T1: 使用隔离合成样本建立真实模型形成质量基线，依据失败案例优化并同样本复评，追加第 4 轮专题报告，保留授权和数据隔离边界。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 记忆形成、范围、证据和隔离评估
- Mode: implementation

## Result

- T1: 同样本英文真实提案召回 35% 到 100%，中文 60% 到 100%，未观察用户未批写入和敏感写入，检索标签不变。详见第 4 轮报告和日志 002–003。
- Review gate: Skipped — [no-subagent] 当前 Pi 没有独立子代理或 csl_review_spawn，MCP 搜索也无调度工具。只有自动 R2，没有显式审查或未解决发现。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 真实模型评估与候选适用条件处理会影响后台长期记忆。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-formation-evaluation/evidence/b84342d7c67e6ceadfbb89e02ffe03d35874990062c5d6bef780384a51f4d90d.json#b84342d7c67e6ceadfbb89e02ffe03d35874990062c5d6bef780384a51f4d90d
- Evidence: 日志 002–003、第 4 轮实施报告和逐例复算。
- Task fingerprint: 27e70cca3ad9223fefdd3c5d11163c00bab471546252f82d7ec149dae731e59a

## Verification

- Passed: 两组离线复算、最终源码摘要、双 SDK 隔离、形成适配器对照、检索回归和 70 个链接通过。自评保持。未做真实项目或全仓测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "使用隔离合成样本建立真实模型形成质量基线，依据失败案例优化并同样本复评，追加第 4 轮专题报告，保留授权和数据隔离边界。"
  }
]
```
