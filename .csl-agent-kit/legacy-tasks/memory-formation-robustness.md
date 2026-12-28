---
legacy: true
task_id: memory-formation-robustness
proposal_id: layered-memory-system
reason: historical
source_sha256: 8c0cb0424171cf7078bb3332f644325d87f8186700a8bd7bce162726f1f5fac2
---

# 扩展记忆形成场景并独立评估泛化能力

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 01:04)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-formation-robustness/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-formation-robustness/original.md)

```
# 扩展记忆形成场景并独立评估泛化能力

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 01:04) |
| Artifacts | [Artifacts](../artifacts/memory-formation-robustness/) |
| Kind | Task |

## Plan

第 4 轮 112 例归入回归集。冻结旧提示、当前提示、同版提交层和 8 个新场景家族的 24 对合成会话。固定一次运行，按 ID 交替顺序，所有结果保留。比较原子提案和整段命中，另查语义、权限与成本。留出结果不用于本轮选择提示。

## Execution Log

### 001 — 冻结

运行前 robust-lock.json 文件 SHA-256 为 cb9bfa2130752d964b5c22f97aa07b9ac7fd3041082aa5c53f4bfd278bdb75ac。两提示匹配第 4 轮真实模型源码摘要。Pi 1.10.0，magpie/codex/gpt-6.3-astra。真实项目关闭，合成数据和独立临时根。

### 002 — 配对观察

48 个会话均保留，结束后评分。旧版和新版召回分别 12/18、16/18，整段通过 18/24、21/24。第 4 例新增临时要求误写。第 1 和 13 例仍未命中。逐条核对和离线复算一致，报告 77 个本地链接可读。无真实项目激活和全仓测试。

## Task Summary

冻结两版提示、共享提交层与分家族留出语料，真实模型对照及退化已记入第 5 轮报告。未针对结果改提示。公开后归入回归用途。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用现有 Core 和真实模型入口，隔离副本加载旧版 | 复算要求匹配锁文件 |
| Stability | A | 两版摘要核验、48 条逐例核对、离线复算 | 每例仅运行一次 |
| Completeness | A | 8 类样本、全部输出、权限、成本与退化均记录 | 同一设计者，非独立双盲 |

## Target
- [x] T1: 分开开发回归集与未参与调优的留出场景，扩展真实模型记忆形成鲁棒性评估，报告泛化、误写、成本和局限，保持真实项目隔离。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 隔离形成与泛化评估
- Mode: implementation

## Result

- T1: 冻结 8 类场景，48 次真实会话配对，旧新版整段通过 18/24 和 21/24。误写与未命中见第 5 轮报告。
- Review gate: Skipped — [no-subagent] Pi 仅提供审查配置，没有独立子代理调度，MCP 无匹配工具。仅自动 R2，无显式审查要求。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨版本模型实验涉及隔离、权限和评分偏差。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-formation-robustness/evidence/d8ec5d601b4304fd8dccfa7ad8a32b2c7729d8b45499da287a45cb33cf3c8dfd.json#d8ec5d601b4304fd8dccfa7ad8a32b2c7729d8b45499da287a45cb33cf3c8dfd
- Evidence: 日志 001–002，冻结摘要、逐项输出和报告。
- Task fingerprint: 7061960dc2bf8800495f958b33d78de16c07e2e9e1d0813a091bfeb285ea2ae4

## Verification

- Passed: 离线复算、48 例审读、77 个链接、专题与快照通过。自评保持，未运行全仓测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "分开开发回归集与未参与调优的留出场景，扩展真实模型记忆形成鲁棒性评估，报告泛化、误写、成本和局限，保持真实项目隔离。"
  }
]
```
