---
legacy: true
task_id: memory-embedding-lifecycle
proposal_id: layered-memory-system
reason: historical
source_sha256: dfadf0b461a68c41674c7b3c154ef122401302693b094e809e483b1f08c3284d
---

# 本地嵌入服务的按需启动、共享、回收与恢复

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 15:49)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-embedding-lifecycle/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-embedding-lifecycle/original.md)

```
# 本地嵌入服务的按需启动、共享、回收与恢复

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 15:49) |
| Artifacts | [Artifacts](../artifacts/memory-embedding-lifecycle/) |
| Kind | Task |

## Plan

用受信本机路径启用托管加载，按配置和数据根共享实例。保留外部套接字优先级。验证生命周期、形成队列与离线回退。

## Execution Log

### 001 — 实施与复核

专题第 11 轮及 embedding-lifecycle-results.json、embedding-formation-results.json。4 个并发建库 CLI 同一 PID，热查询 115 ms。隔离实例被终止及空闲回收后均成功唤醒。查询状态不续期，外部服务保留，解释器缺失报告降级。形成队列中模型加载移到提交后，33 次观察心跳无阻塞。历史复算目录差异已通过恢复临时清单解决。新旧代码语法、技能树、csl-evals、三组历史复算与 161 个报告链接通过。临时服务及虚拟环境清理，当前状态 disabled，未运行单元测试或全仓套件。

## Task Summary

托管服务按需启动、共享锁、释放与连接恢复，增加 embedding status，后台在队列锁外同步。用户需提供受信模型路径与解释器。未修改真实项目或全局配置。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用推理和外部服务 | 依赖 Unix、Python 和 curl |
| Stability | A | 并发、崩溃、退出、心跳与回退观测 | 无长期压力结果 |
| Completeness | A | CLI、文档、真实模型与资源快照 | 未验证其他硬件 |

## Target
- [x] T1: 本地向量按需启动，跨进程复用单例，空闲释放、异常恢复、状态版本与资源查询，保留外部服务及 FTS5 降级，实测并追加报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 嵌入服务生命周期和索引调用
- Mode: implementation

## Result

- T1: 日志 001 与专题第 11 轮实测，并发共享、空闲回收、崩溃恢复、资源状态、队列心跳与故障回退。
- Review gate: Skipped — [no-subagent] 无独立调度工具，MCP 搜索无匹配，仅自动 R2。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨进程生命周期与队列同步。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-embedding-lifecycle/evidence/e2b97878f5449f4d550cc8bc3fa3aff82349461d9b2ae02e4456f3dad2a6460d.json#e2b97878f5449f4d550cc8bc3fa3aff82349461d9b2ae02e4456f3dad2a6460d
- Evidence: 日志 001 与报告实测。
- Task fingerprint: f40be9208b206a3a78dc27ac9ac586cb4a6f0c1abf26762ec9d2a8e99f9d0af5

## Verification

- Passed: 快照、真实模型记录与技能检查通过，自评不变。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "本地向量按需启动，跨进程复用单例，空闲释放、异常恢复、状态版本与资源查询，保留外部服务及 FTS5 降级，实测并追加报告。"
  }
]
```
