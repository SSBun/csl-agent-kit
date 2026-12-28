---
legacy: true
task_id: pi-memory-full-label-link
reason: historical
source_sha256: 06125cc4080fdc66773bd6240d1babad3de9f0b0f0eeeab16ba6a4110efdb28a
---

# 让 Pi 底栏 Memory 标签整段可点击

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-19 16:32)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/pi-memory-full-label-link/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/pi-memory-full-label-link/original.md)

```
# 让 Pi 底栏 Memory 标签整段可点击

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-19 16:32) |
| Kind | Task |

## Target
- [x] T1: 底栏已有 Memory Dashboard 链接时，图标和同行 Memory 状态文本均指向同一链接。

## Self Assessment

- Simplicity: S。原有链接函数直接接收完整状态标签。
- Stability: A。核对有链接、无链接和终端不支持链接时的输出。
- Completeness: A。验证链接覆盖图标与彩色计数，未在真实终端点击。

## Result

- T1: OSC 8 覆盖完整图标和有颜色的状态文本。无链接、非 TUI 或不支持链接时保持原文。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 修改现有底栏标签的链接范围
- Snapshot: memory-bridge.ts SHA-256 363c3076f1a714ffa3801c5240a10e1a906a654871d6befd8d63f6894341ce22
- Evidence: 实际 pi-tui 链接函数输出对比
- Result clarity: 图标与状态文本打开同一 Dashboard
- Bounded impact: 只影响底栏 Memory 标签
- Low risk: 保持链接地址、状态计算及纯文本回退
- Sufficient verification: 验证彩色标签在 OSC 8 内及三个回退场景
- Task fingerprint: 6c87ccb4e23979cd7932aaf59e5566dc9566c89180cdb3ef314fd8442767581d

## Verification

- Passed: Node 语法和 git diff --check 通过，未实地点按或运行项目测试
```

## 目标

```
[
  {
    "id": "t1",
    "description": "底栏已有 Memory Dashboard 链接时，图标和同行 Memory 状态文本均指向同一链接。"
  }
]
```
