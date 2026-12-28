---
legacy: true
task_id: investigate-disable-memory
reason: historical
source_sha256: e454def83dcc4fc131d7d29d366e372b5d4fe037e564c84027670497f59e7572
---

# 检查 Memory 临时停用方式与影响

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-03 15:24)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/investigate-disable-memory/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/investigate-disable-memory/original.md)

```
# 检查 Memory 临时停用方式与影响

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-03 15:24) |
| Kind | Task |

## Execution Log

### 001 — 停用边界核对完成

检查 bin/memory/service.js、cli.js、daemon.js、Pi memory-bridge.ts、csl-context-hooks.ts 与两个内置 Memory Hook。当前检查范围无统一关闭开关；Pi 无条件注册 bridge，session_start 和 enqueue/dashboard 可启动服务，before_agent_start 独立读取并清理 temp。仅禁用维护 Hook 会触发未入队提示且不推进游标。服务共享且当前 status 返回 running true、active 含其他工作区、2 running 批次。CLI stop 使用 ifIdle，忙时拒绝。建议增加默认开启的统一开关并在所有入口执行前检查，再排空或明确中止活动工作后停服务；当前仅提供诊断和现有命令，不执行停用。

## Task Summary

仅检查 Memory 临时关闭路径，未修改配置、源码或记忆数据，未停止服务。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 聚焦关闭入口与共享依赖，未扩展到故障修复。 | 无已知实质缺口。 |
| 稳定性 | A | 静态追踪启动、索引注入、入队、停止路径并读取实际服务状态。 | 未执行停用演练，运行状态会变化。 |
| 完整性 | S | 明确现有命令不足、推荐最小方案及恢复风险。 | 未实施统一开关，用户当前询问关闭方式。 |

## Target
- [x] T1: 核对当前 Memory 配置、服务与宿主入口，给出保留数据且影响范围明确的临时关闭和恢复方法，不执行停用

## Result

- T1: 已核对 Pi 独立 bridge、两个 Memory Hook、service 自动启动和 ifIdle 停止路径；现有停服务或禁用 Hook 不能构成无副作用的完整关闭，建议统一开关覆盖所有入口并保留数据与队列。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 只读诊断和操作建议，无配置或源码修改。
- Snapshot: owner-attested: current service.js cli.js daemon.js pi/lib/memory-bridge.ts pi/extensions/csl-context-hooks.ts and Memory hook sources inspected
- Evidence: Execution Log 001；实际状态 running true，其他工作区有运行批次。
- Task fingerprint: 2f31b58c27bcb330cd603c8582743bf32b7e652af6d134ef5983e38a8887da07

## Verification

- Passed: 结论限定当前检查的入口；未执行停服务、配置修改或测试；服务状态仅为检查时快照。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "核对当前 Memory 配置、服务与宿主入口，给出保留数据且影响范围明确的临时关闭和恢复方法，不执行停用"
  }
]
```
