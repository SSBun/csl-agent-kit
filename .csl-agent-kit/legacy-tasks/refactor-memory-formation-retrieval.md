---
legacy: true
task_id: refactor-memory-formation-retrieval
proposal_id: layered-memory-system
reason: historical
source_sha256: 9125ff78f3e9b312922e5eb40b7c3be335cdf8892b77e94f61016001d149c610
---

# 围绕记忆形成、保存与按需检索重构 Agent Memory

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 23:08)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/refactor-memory-formation-retrieval/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/refactor-memory-formation-retrieval/original.md)

```
# 围绕记忆形成、保存与按需检索重构 Agent Memory

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 23:08) |
| Artifacts | [Artifacts](../artifacts/refactor-memory-formation-retrieval/) |
| Kind | Task |

## Plan

1. 固定现有 CLI 评估，核对专题范围和实际 Task 入口。
2. 实现只读形成建议、类型化元数据、按任务检索和渐进读取，保留确定性写入和授权边界。
3. 用隔离 CLI 进程验证形成、存储、跨任务检索与纠错，对照旧样本并更新参考报告。当前 Pi 无独立子代理。

## Execution Log

### 001 — 工作区基线

引擎摘要 5a51f3e5 与上一轮一致。复跑 Recall@3 80%、最大 924 字节、P95 51.18 ms。项目查询无相关命中。按本轮确认范围实现前台协议和 CLI，不替代专题规划的后台服务，不改真实库。

### 002 — 形成与检索

新增只读 propose 和 plan。提案按价值与证据筛选，在已有事务内复查新增或补证前置条件。按任务意图、技术和场景融合多路候选，返回预算内摘要。更新 Agent Memory 与 Task 协议。用户级授权依赖调用方，未开放自动批准。

### 003 — 对照与报告

原生与外部 SQLite 两组隔离运行一致，24 次形成判断、7 项存储、8 项检索及 A/B/C 跨进程流程通过。旧 18 场景标签和非耗时指标未变。报告追加第 2 轮，核对 42 处引用、专题规格和引擎摘要。当前 Pi 工具及 MCP 无独立子代理，按自动 R2 规则跳过独立审查。

## Task Summary

交付 CLI 形成建议、版本条件、类型化知识、上下文检索、协议、评估与专题实施报告。原有 CLI 查询兼容。未写真实记忆、未启动服务，未运行全仓测试，未测真实模型主动遵循率。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用事务、属性表和输出预算，无新依赖 | 上下文查询需要额外候选通道 |
| Stability | A | 双适配器流程和原样本比较，过期写入、隔离与修订检查通过 | 未压测大规模标签查询 |
| Completeness | A | 三个问题均有调用契约、实现、隔离样本和第 2 轮报告 | 调用方仍须判断长期价值和权限 |

## Target
- [x] T1: 按三个核心问题重构记忆形成、存储维护和任务检索流程，验证跨会话使用并更新设计专题实施报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 本轮 CLI 与 Agent 协议涉及 MEM-01、05、06、08、12、16 的范围、授权、维护、检索和降级部分；不启动异步服务
- Mode: implementation

## Result

- T1: formation-flow.json 双适配器一致，formation-before/after.json 标签无变化，技能检查通过，专题实施报告第2轮已回读，42处文件链接有效。
- Review gate: Skipped — [no-subagent] 当前 Pi 无子代理调度工具，MCP 无 subagent 或 delegate 工具。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 涉及写前判断、任务行为和检索排序
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/refactor-memory-formation-retrieval/evidence/b2470b0450fb0e7a454c60296a6a8d70988873bdf576bc7293a064a71afd2cd9.json#b2470b0450fb0e7a454c60296a6a8d70988873bdf576bc7293a064a71afd2cd9
- Evidence: 执行日志002-003，隔离评估与专题报告
- Task fingerprint: 251790d9a96c9f8d27b1e2013b1d386a5da51caea4e70ad5ed1e69c3b1bd97c6

## Verification

- Passed: 快照、语法、Skill 质量、隔离跨进程重跑与报告字节比较均通过，专题 fresh。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "按三个核心问题重构记忆形成、存储维护和任务检索流程，验证跨会话使用并更新设计专题实施报告。"
  }
]
```
