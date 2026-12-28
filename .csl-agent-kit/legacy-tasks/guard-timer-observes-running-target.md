---
legacy: true
task_id: guard-timer-observes-running-target
reason: historical
source_sha256: cb978fadd1733ecef0e58510f4d9e26445d9a648f96dc78f66d8d08071f4f7af
---

# 让 Guard 在目标运行时按计时执行观察轮次

**归档原因**　历史导入记录　·　**原状态**　Cancelled (2026-12-08 21:55)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-timer-observes-running-target/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-timer-observes-running-target/original.md)

```
# 让 Guard 在目标运行时按计时执行观察轮次

| Field | Value |
| --- | --- |
| Status | Cancelled (2026-12-08 21:55) |
| Kind | Task |

## Target

- [ ] T1: 自动监督已启用且计时到期时，即使绑定目标正在运行，Guard 也执行一次观察轮次，可读目标状态与公开进展。
- [ ] T2: 目标正在运行时的观察不发送提示、不改动目标会话、不替用户确认。目标空闲后的正常投递仍经状态核验，真正等待用户、停止及未知投递的现有保护保持有效。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "自动监督已启用且计时到期时，即使绑定目标正在运行，Guard 也执行一次观察轮次，可读目标状态与公开进展。"
  },
  {
    "id": "t2",
    "description": "目标正在运行时的观察不发送提示、不改动目标会话、不替用户确认。目标空闲后的正常投递仍经状态核验，真正等待用户、停止及未知投递的现有保护保持有效。"
  }
]
```
