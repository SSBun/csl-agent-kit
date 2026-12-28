---
legacy: true
task_id: memory-selection-comparison
proposal_id: layered-memory-system
reason: historical
source_sha256: 5f81659132d6fcc332e5ba1fc16a970109bbcc7a687625b3db0e43ebe065c1a1
---

# 对照四种记忆选择方案的任务效果与成本

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 13:50)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-selection-comparison/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-selection-comparison/original.md)

```
# 对照四种记忆选择方案的任务效果与成本

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 13:50) |
| Artifacts | [Artifacts](../artifacts/memory-selection-comparison/) |
| Kind | Task |

## Plan

固定题库、评分与模型，按题轮换四种方案，保留所有样本并离线复算。

## Execution Log

### 001 — 采集与复核

版本锁 7bb35de24f0c18019d2097fccfb3c2611575c6b0df370da8a32fc3f16dd7202a。四个临时项目、20 题、80 个独立真实会话。零调用错误。结果摘要 183c1d7b421acf9135a671699c48dcd7469e69c09f30c681bbdc9aabfedc2174。离线主评分、配对、Token 加总、128 个报告链接及脚本语法通过。推理进程已停止，临时依赖及权重已清理。

## Task Summary

A/B/C/D 通过 11/12/15/15 题，各 20 题。C 和 D 逐题成败相同，D 总 Token 为 C 的 1.97 倍。见专题第 9 轮决策前实验。未修改生产默认策略，未跑全仓测试。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用主库和 Pi SDK，工具限定候选 | 模型环境需准备 |
| Stability | A | 版本冻结、同序断言、离线复核 | 延迟有随机性 |
| Completeness | A | 结果按题保留，成本和约束分开报告 | 样本小且同一设计者 |

## Target
- [x] T1: 相同任务、记忆和主模型下实测 A/B/C/D，比较成功率、约束召回、干扰、Token 与端到端延迟，在决策前披露数据和局限，不切换生产策略。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 隔离评估主 Agent 选择记忆的效果
- Mode: implementation

## Result

- T1: 日志 001，80 会话，四组质量、约束和成本均已复算，专题报告已追加。
- Review gate: Skipped — [no-subagent] 当前 Pi 仅审查配置，无独立调度工具，MCP 搜索无匹配。仅自动 R2，无显式审查要求。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 真实模型多路比较与新评分器。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-selection-comparison/evidence/467ba71ad38281441c65160db8d69bfe6bcc6b0841f5509c5047f9753ecf1ad4.json#467ba71ad38281441c65160db8d69bfe6bcc6b0841f5509c5047f9753ecf1ad4
- Evidence: 日志 001 与专题第 9 轮决策前实验。
- Task fingerprint: 1f528cfb9c2734455088726b2ddfcda933e81dcb9dce106a7ee2fa55287edc27

## Verification

- Passed: 快照、主评分、配对与用量复算通过，自评不变。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "相同任务、记忆和主模型下实测 A/B/C/D，比较成功率、约束召回、干扰、Token 与端到端延迟，在决策前披露数据和局限，不切换生产策略。"
  }
]
```
