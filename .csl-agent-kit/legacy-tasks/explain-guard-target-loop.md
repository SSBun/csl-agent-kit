---
legacy: true
task_id: explain-guard-target-loop
reason: historical
source_sha256: a92b8d48b7c4b3bd48e9da7002dc76e341b1ab2d53098b66653b8ae4ca65ab17
---

# 解释 Pi Guard 与目标会话的监督循环

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 19:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/explain-guard-target-loop/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/explain-guard-target-loop/original.md)

```
# 解释 Pi Guard 与目标会话的监督循环

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 19:33) |
| Kind | Task |

## Target
- [x] T1: 基于当前实现解释自动监督轮次和人工轮次如何触发、读取、决策、投递、确认和停止，并区分用户当前实例的运行条件。

## Execution Log

### 001 — 追踪当前双会话循环

从 Pi 查看器的 chat 和 activate 分流、Guard 运行时队列、计时和目标事件，到目标桥接投递、独立的接收与结束回执逐项核对。批准恢复活着的 Guard 会主动排一次检查。关闭 Pi 聊天浮窗解除等待，只更新目标版本和状态，不补发已经跳过的唤醒。现场只读查询显示目标 idle，Guard needs_attention、enabled=false、无下次计时及投递记录。未改动现场监督状态。

## Task Summary

本次是聊天中的源码解释，未修改交付文件。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 围绕一轮实际交接解释人工输入与自动检查。 | 保持在当前 Pi Guard 机制。 |
| 稳定性 | A | 交叉核对扩展、桥接、daemon 与只读现场查询。 | 未主动触发业务轮次。 |
| 完整性 | S | 包含触发、前置条件、报告、投递来源、回执和终止边界。 | 现场状态是一次观察。 |

## Result

- T1: 已追踪人工 chat 和自动 wake 分流、触发排队、状态与历史、报告审批条件、带标记的目标输入和回执闭环，以及现场 Guard 停用、目标 idle 的独立状态。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 仅聊天解释与只读核查，未修改交付文件或现场状态。
- Snapshot: read-only:guard-loop-current-source-and-live-status
- Evidence: csl-guard.ts、guard-chat.ts、bridge.js、daemon.js、client.js 入口和事件；现场只读状态、投递记录。
- Task fingerprint: fd31bf540e9ae0581aff04ccd9b372089cce3507960296d6a097fd7308f73808

## Verification

- Passed: 主要结论逐项对应源码，现场记录确认当前实例无计时且无投递。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "基于当前实现解释自动监督轮次和人工轮次如何触发、读取、决策、投递、确认和停止，并区分用户当前实例的运行条件。"
  }
]
```
