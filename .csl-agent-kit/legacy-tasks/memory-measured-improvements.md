---
legacy: true
task_id: memory-measured-improvements
reason: historical
source_sha256: bd37568711e928b233fa3388aa167ab811109700f6223ff09322a0cc400803d3
---

# 按基线优化记忆系统并对照复测

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 19:55)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-measured-improvements/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-measured-improvements/original.md)

```
# 按基线优化记忆系统并对照复测

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 19:55) |
| Artifacts | [Artifacts](../artifacts/memory-measured-improvements/) |
| Kind | Task |
| Parent | memory-evaluation-and-evolution |

## Plan

1. 扩展隔离评估与旧版记录，保留原 18 场景和比较器。
2. 依据漏召回、旧记录、重复项、大输出及读写成本改进 CLI、生命周期与调用协议。
3. 对照复测并验证兼容性，记录尚未达到的建议指标。当前无子代理工具。

## Execution Log

### 001 — 基线

原始引擎复测标签一致，P95 79.96 ms。专题门槛为参考，不能以修改原评分换取达标。

### 002 — 实现与复测

新版本采用只读检索、两种 SQLite 适配器、版本快照重放、词面回退与字节预算，补充作用域诊断、结构化记忆、冲突、来源和版本反馈。初版万条高频查询退化至约 1.6 秒，改为 FTS 驱动且先限候选后聚合，复测 39.64 ms。混合读写使用不改变可见性的 useful 反馈，两个版本均重跑。

### 003 — 结果

原 18 场景 Recall@3 80%，P95 48.36 ms，峰值 924 字节。隔离与并发通过，两个适配器迁移、重放、维护检查通过。详情见 evals/memory/README.md。Pi 未提供子代理，按新规则记录跳过。

## Task Summary

修改记忆引擎、存储、命令和使用协议，补充独立评估脚本和对照报告。无实际用户库迁移。语义漏召回、重复和旧事实仍有残留，空库增加，未覆盖十万条或所有提议案例。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用 SQLite 和现有 CLI，无外部服务 | 两个适配器需要同步维护 |
| Stability | A | 两适配器生命周期与并发、迁移、快照对照 | 未覆盖所有平台和真实 Agent |
| Completeness | A | 参考目标逐项评估并报告差异，质量检查通过 | 目标为参考，词面检索不能替代语义判断 |

## Target
- [x] T1: 依据评估落实已确认的各项改进，报告同样本复测差异与局限。

## Result

- T1: evals/memory/README.md 与前后报告。原套件召回 73.33% 至 80%，两种存储适配器迁移通过，语义和存储目标尚有差距。
- Review gate: Skipped — [no-subagent] 当前 Pi 工具列表没有独立只读子代理调度工具
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 引擎、事务和版本升级
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-measured-improvements/evidence/3c9a844effd18a29745b215e377e79bcf2e5d7b6d863e737cad3b0ed38736100.json#3c9a844effd18a29745b215e377e79bcf2e5d7b6d863e737cad3b0ed38736100
- Evidence: 日志002-003及评估报告
- Task fingerprint: 7216a976b84a5204c8c3c9f9492ebdab2f4abf2fb25c5926c1cb4608e5c1dd0d

## Verification

- Passed: 核验快照和比较器，语法与 Skill 质量门禁通过，限制已记录。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "依据评估落实已确认的各项改进，报告同样本复测差异与局限。"
  }
]
```
