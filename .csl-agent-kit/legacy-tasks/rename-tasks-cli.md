---
legacy: true
task_id: rename-tasks-cli
proposal_id: task-system-v2
reason: historical
source_sha256: 342d40c6d9288571733f4700c6b4cc4c7a0fe1e5c5abf04ec59dd9baebf41b9d
---

# 统一 tasks 命令入口

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 14:13)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/rename-tasks-cli/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/rename-tasks-cli/original.md)

```
# 统一 tasks 命令入口

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 14:13) |
| Kind | Task |

## Target
- [x] T1: CLI、帮助和现行示例统一使用 tasks，不提供 tasks-v2 别名。

## Plan

替换入口与现行文档，核对帮助和路由。

## Execution Log

### 001 — 命令改名

入口、帮助与七处示例统一为 tasks，未添加旧别名。语法检查通过，实际帮助显示新名称。

## Task Summary

**CLI** [入口](../../../bin/) 更新命令分发与帮助。

**文档** [存储决策](../topics/task-system-v2/resources/storage-decisions.md) 同步命令示例。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 只改名称，无兼容分支 | 未发现额外复杂度 |
| 稳定性 | A | 路由和帮助核对一致 | 旧调用需更新 |
| 完整性 | S | 示例与来源检索无旧入口 | 历史记录保持原样 |

## Topic

- Schema: task-topic/v1
- Reference: self:task-system-v2
- Repository: local
- Revision: 49f348d52752c560fe0aeffc5ca63a4497a0b7457ba4e9a51e984b049a3c9e57
- Applies: TS-03
- Mode: implementation

## Result

- T1: 命令路由、帮助与示例为 tasks，无旧别名。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅改命令字符串
- Snapshot: a8e64df9527e24ca529dc3e9cebcc4215c147739c60330ba0394c4055797e459  -
- Evidence: 日志 001
- Result clarity: 明确去掉版本后缀
- Bounded impact: 只改命令名称和说明
- Low risk: 按要求旧调用不再分发，未改存储
- Sufficient verification: 源码与示例检索，语法及帮助通过
- Task fingerprint: d6abcf8daaf693810c4a3f9934c88b64690ceb16f6a6681686eef6fa2e0066e9

## Verification

- Passed: 再次运行新命令帮助确认入口有效。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "CLI、帮助和现行示例统一使用 tasks，不提供 tasks-v2 别名。"
  }
]
```
