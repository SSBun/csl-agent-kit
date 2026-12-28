---
legacy: true
task_id: memory-retrieval-quality
proposal_id: layered-memory-system
reason: historical
source_sha256: d42b32e2dbfbd6e50f1e99e94e77c8428023454e0aa2d7a8b74db1f5b588913d
---

# 优化记忆检索质量与上下文效率

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 01:31)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-retrieval-quality/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-retrieval-quality/original.md)

```
# 优化记忆检索质量与上下文效率

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 01:31) |
| Artifacts | [Artifacts](../artifacts/memory-retrieval-quality/) |
| Kind | Task |

## Plan

冻结扩展样本、评分和原实现。按回归集改进术语匹配、上下文排序、重复和时效判断及摘要预算。冻结后查看留出输出，复算旧版记录，追加专题报告。

## Execution Log

### 001 — 开发与留出

设计文件 SHA-256 为 64cd7d67cb0317630bec7e02fcd99b433435a2e5228b9111d117e3930c9a7ca8。先采集两组基线。固定产品后留出召回 39.74%→61.54%，回归 53.57%→92.86%，原组 80%→93.33%。未依据留出结果修改词表。原 CLI P95 上升，旧版本无过时证据仍保留。

### 002 — 自检

双适配器边界与形成、双 SDK 隔离、并发、生命周期、规模、Provider、历史评分、技能质量和 106 个链接通过。未运行全仓单元测试，未修改真实数据。

## Task Summary

扩展 FTS5 术语通道并优化上下文、候选折叠和摘要预算。三组基线与结果、五条未命中的留出查询及向量候选建议见第 7 轮报告。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 沿用 SQLite 与 CLI，没有新服务或迁移 | 词表需要维护 |
| Stability | A | 边界、隔离、适配器和三组对照通过 | 数字标签启发式与 CLI 尾延迟有风险 |
| Completeness | A | 检索、时效、效率、留出、取舍均有记录 | 作者知晓题目，未测真实生产分布 |

## Target
- [x] T1: 先冻结扩展基线与独立留出集，优化改写、跨语言、跨模块检索和去重时效及预算效率，验证隔离与回归，追加第 7 轮报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 检索排序、适用条件、预算与评估
- Mode: implementation

## Result

- T1: 原组、扩展回归、留出召回率分别为 93.33%、92.86%、61.54%。三组无泄漏。旧项及延迟限制、向量方案见第 7 轮报告。
- Review gate: Skipped — [no-subagent] 当前 Pi 仅有审查配置，无独立审查或子代理调度工具，MCP 搜索无结果。仅自动 R2，无显式审查义务。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 共享检索排序与候选过滤影响上下文和时效。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-retrieval-quality/evidence/6ef8108169fc1c7ec8ede6c2773153f2fadd82fec3ce9657eab416f3ad35569f.json#6ef8108169fc1c7ec8ede6c2773153f2fadd82fec3ce9657eab416f3ad35569f
- Evidence: 日志 001–002 及第 7 轮报告。
- Task fingerprint: 00f760505c899ac415365f7a2188941d90d87b6a4d37cccab517c675e6e50ee6

## Verification

- Passed: 快照与前后实现摘要、逐组复算、双适配器、技能和专题链接通过。自评保持，未跑全仓单元测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "先冻结扩展基线与独立留出集，优化改写、跨语言、跨模块检索和去重时效及预算效率，验证隔离与回归，追加第 7 轮报告。"
  }
]
```
