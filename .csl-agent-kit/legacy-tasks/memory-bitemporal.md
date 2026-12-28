---
legacy: true
task_id: memory-bitemporal
proposal_id: layered-memory-system
reason: historical
source_sha256: a07b5878e66800cfe945e236ee7cc65a98964f5313a3b391f26de64ce4d58cc6
---

# 第 15 轮：双时态事实关系与检索评估

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 22:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-bitemporal/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-bitemporal/original.md)

```
# 第 15 轮：双时态事实关系与检索评估

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 22:25) |
| Artifacts | [Artifacts](../artifacts/memory-bitemporal/) |
| Kind | Task |

## Scope

新增项目级双时态事实边、实验命令及评估，保持生产入口不变。

## Plan

冻结设计与输入，实施后在开发组验证，再冻结并正式采集，核对索引和命令行，追加专题。

## Execution Log

### 001 — 实施和自检

第 15 轮实现四种时间查询及显式更正和例外恢复。128 个对象每组点查和时间线 128/128。独立 CLI 跨进程两次写入、四模式已核对。附加时序边界及向量、FTS、离线观测通过。专题第 15 轮及 temporal-graph-results.jsonl、temporal-graph-index.json 记录正式与补充结果。脚本语法、实现锁、旧 B1 复算、219 个专题链接和 19 个说明链接已核对。临时服务及环境已清理，未运行单元或全仓套件。

## Task Summary

双时态关系可在实验项目中使用。直接属性索引在当前点查中更快，双时态支持还原迟报前的事实版本。未修改默认路径。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | B | 复用 B1，独立事实表和命令 | 需要显式登记事实 |
| 稳定性 | B | 注入回滚、幂等、撤销清除和隔离 | 未做并发压力 |
| 完整性 | A | 四模式实测、主对照及索引控制 | 同模板机制验证，历史遵守当前可见性 |

## Target
- [x] T1: 在 B1 上实现事实有效时间与系统记录时间，验证当前、历史、当时所知及时间线查询，实测性能并追加专题报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 时序事实、证据、作用域和修订安全
- Mode: implementation

## Result

- T1: 日志 001 及专题第 15 轮，四模式、边界、检索成本与控制。
- Review gate: Skipped — [no-subagent] Pi 和 MCP 搜索均无独立调度能力，只有自动 R2。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 双时态事务、检索及评估。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-bitemporal/evidence/dea5093b31868307ce0cceadc9cc0586c3286d1286d860b57f61f5d37293a231.json#dea5093b31868307ce0cceadc9cc0586c3286d1286d860b57f61f5d37293a231
- Evidence: 日志 001 与实验原始记录。
- Task fingerprint: 10d85e8707e402de7ce0126716bfdfe23ff36f714d93fab2a2f1ce189d22f63b

## Verification

- Passed: 锁、快照及正式组复算通过，自评不变。
```

## 范围

```
新增项目级双时态事实边、实验命令及评估，保持生产入口不变。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在 B1 上实现事实有效时间与系统记录时间，验证当前、历史、当时所知及时间线查询，实测性能并追加专题报告。"
  }
]
```
