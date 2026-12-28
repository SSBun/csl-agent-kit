---
legacy: true
task_id: subagent-context-compaction
proposal_id: subagent
reason: historical
source_sha256: 9d28922da76cbf50f0d404db18f4fa7b8821e9ef5fa491a3c90f3a1421577a48
---

# P4.3.4 复用 Pi 原生接口压缩子代理上下文

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 01:21)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/subagent-context-compaction/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/subagent-context-compaction/original.md)

```
# P4.3.4 复用 Pi 原生接口压缩子代理上下文

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 01:21) |
| Artifacts | [Artifacts](../artifacts/subagent-context-compaction/) |
| Kind | Task |

## Target
- [x] T1: 普通子代理在续聊与工具轮次间按需压缩工作上下文，保留原始历史和摘要状态，遵守权限、预算、取消和审查隔离，失败安全回退。

## Plan

复用 Pi 公开接口，只转换发往模型的消息。保留检查点，增量合并摘要，按运行核算用量。以两套 SDK 验证跨进程恢复、工具交互、取消与回退。

## Execution Log

### 001 — 实施与观察

Pi 1.4.0、1.10.0 严格类型检查通过。两版真实 SDK 使用模拟供应商和隔离目录，[演示副本](../artifacts/subagent-context-compaction/evidence/compact.mjs) 分别执行 create、resume、disabled、tools、budget、failure、cancel 阶段。[观察](../artifacts/subagent-context-compaction/evidence/observations.log) 记录强制小阈值下工作上下文估算 1809 到 576，恢复后 663 到 201。原始标记始终在历史，未写入注入摘要。两轮工具交互均保留配对，预算耗尽后没有下一请求，摘要截断后保留原始输入，取消为 cancelled。另行复核原 Reviewer 离线演示 20 轮与漂移拒绝。未跑项目测试或真实供应商压缩。

## Task Summary

**压缩** [上下文转换](../../../pi/lib/subagent-compaction.ts)、[运行时](../../../pi/lib/subagent-runtime.ts) 与[扩展](../../../pi/extensions/csl-subagent.ts) 复用 Pi 设置及模型注册表。

**说明与回归** [使用指南](../../../docs/guide.md)、[用例](../../../tests/pi-subagent.test.mjs) 及 Topic S10 记录边界。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用原生切分及摘要接口 | 需维护原始消息偏移 |
| 稳定性 | A | 双 SDK 回退、预算、取消和恢复观察 | 估算不能保证不超窗 |
| 完整性 | A | 工具轮次与续聊均检查，Reviewer 隔离 | 未验证真实摘要质量 |

## Topic

- Schema: task-topic/v1
- Reference: self:subagent
- Repository: local
- Revision: 96d1be4f60af7a116a387c2a10cc0ebe209efccec49b1a75002dc1c51320cfd2
- Applies: P4.3.4
- Mode: maintenance

## Topic Adoption

- Evidence: S10 工作上下文压缩，仅普通身份，原始历史与 S8 持久化保留。

## Result

- T1: 双 SDK 请求投影、持久化、工具轮次、预算回退和独立审查兼容观察见日志 001。
- Review gate: Passed — TR-1 快照散列及漂移保护核验通过，TR-2 恢复再授权在模型前执行，存档完整性检查已核对。复审无阻断。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 补充快照、授权和持久化实现
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/subagent-context-compaction/evidence/3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8.json#3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8
- Evidence: T1
- Task fingerprint: 3af09ef204e992e5e4dd033b5c4904b84122066bc0008124d5099d1338b87c93
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/subagent-context-compaction/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/subagent-context-compaction/evidence/3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8.json#3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8 | incomplete | 35726d3aa3e4b79b6fe72eac1a7220411cb8c9b778f60c319f8a024adb18a707 |
| 02 | [Round 02](../artifacts/subagent-context-compaction/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/subagent-context-compaction/evidence/3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8.json#3f44dd2b89f51d4d794ce8bb6038dc77f2c9af8ffde799dd211fed7aec4f5cb8 | no blocking findings | 7a6bd7f13db4a28f0afa3b4d4d001f156324e54c6765c2ae30e33470e0fe0152 |

## Verification

- Passed: 两版 SDK 类型检查与隔离模拟演示、用例语法、快照与两份报告通过，未跑测试套件或真实模型。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "普通子代理在续聊与工具轮次间按需压缩工作上下文，保留原始历史和摘要状态，遵守权限、预算、取消和审查隔离，失败安全回退。"
  }
]
```
