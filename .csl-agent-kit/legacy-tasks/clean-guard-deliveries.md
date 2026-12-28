---
legacy: true
task_id: clean-guard-deliveries
reason: historical
source_sha256: b1eda169641aa44ca03c307b30aa1f2596b375f4411717b5fb1b82649a904366
---

# 从 Guard 浮窗一次清理旧投递

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 17:11)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/clean-guard-deliveries/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/clean-guard-deliveries/original.md)

```
# 从 Guard 浮窗一次清理旧投递

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 17:11) |
| Artifacts | [Artifacts](../artifacts/clean-guard-deliveries/) |
| Kind | Task |

## Target
- [x] T1: 用户可在当前 Guard 浮窗使用 /clean 一次处置全部遗留的未知投递，无需逐条查看或确认。浮窗显示处置数量，清理后这些旧记录不再阻止显式恢复或重启。
- [x] T2: 清理仅作用于当前有控制权的 Guard。保留投递历史及其结果未知的事实、配置和聊天。正在进行的投递及目标会话的真实等待仍按原约束处理。清理不重发旧指令或自动启动监督。

## Plan

1. 复用查看端身份校验和投递处置写入，一次处置当前 Guard 的未知投递。
2. 在浮窗补全、处置反馈和文档中提供新入口。验证旧账本、清理数量、重试、权限、保留历史和恢复行为。

## Decisions

用户确认显式输入一次 `/clean` 即为批量处置。保留原投递 ID、内容和原因，记为人工放弃追踪且结果未知。正在处理的投递保留，清理与启动监督各自发起。

## Execution Log

### 001 — 对齐与入口定位

本任务只新增 `/clean`，已有浮窗恢复任务和较宽的 Guard 设计计划各自保留。桥接已具备 `viewer_control` 和单条处置机制。批量操作复用同一权限链路、空闲检查与一次写入，独立于模型。不操作用户实际账本。

### 002 — 实现与验证

浮窗命令通过当前查看端向主会话桥提交批量处置。桥沿用权限、代次和空闲检查，保留未知结果及去重记录。一次写入移除阻塞，重复请求按当时的未知条目返回数量。不触发监督或旧投递。

隔离 Pi SDK 1.9.0 验证了 13 项行为，包括从真实浮窗编辑器一次处置 70 条旧记录、重复执行、只读拒绝、目标忙碌拒绝、保留其他 Guard 及正在进行的投递和显式恢复。JavaScript 语法、SDK 类型和 diff 检查通过。未加载用户原 Pi 会话，未运行单元测试或项目测试套件。见[隔离检查](../artifacts/clean-guard-deliveries/evidence/clean-smoke.json)。

## Task Summary

**Guard 运行时**（[bin/guards](../../../bin/guards/)）复用现有投递处置，把当前 Guard 的旧未知投递一次记录为放弃追踪，保留账本及实际结果未知的状态。

**Pi 浮窗**（[pi](../../../pi/)）为 `/clean` 增加命令补全、批量处置反馈和说明。已有逐条核对和处置入口继续可用。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 新命令复用当前查看端、投递处置校验和写入流程。一次写入处置所有目标条目。 | 批量处置的记录需单独保留以便查账和去重。 |
| 稳定性 | A | SDK 隔离会话、进程与 IPC 观察了批量写入、重试、只读权限、目标忙碌和待确认。类型及语法通过。 | 当前证明覆盖本地模拟模型和隔离实例。实际用户会话尚未加载更新。 |
| 完整性 | A | 新命令、补全、提示、计数、旧历史保留和恢复均已落实。 | 独立审查受当前工具能力限制。 |

## Block

- Reason: 当前 Pi 会话没有可调用的独立只读审查工具。已完成代码、隔离验证和证据快照，独立审查待执行。
- Unblock when: 可在新上下文中调度具备实际只读限制和工作区访问的独立审查者，审查当前快照后继续验收。

## Result

- T1: 实际浮窗编辑器一次提交并收到 70 条处置回执。重复请求显示无旧投递。原先被未知结果阻止的 Guard 在清理后可明确恢复，原会话保留。见 clean-smoke.json。
- T2: 隔离 IPC 拒绝只读和忙碌时的清理。其他 Guard、已结算记录及活跃投递保留，目标真实待确认仍阻止重启。已处置的记录保留原指令、原因和结果未知状态，清理没有启用监督或触发模型，显式恢复未重发旧指令。见 clean-smoke.json。
- Review gate: Required — 批量处置改变持久投递状态，需要独立只读审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 新增改变投递恢复阻塞的批量命令，涉及授权、持久账本及去重边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/clean-guard-deliveries/evidence/a1f53c391ccebed365bfd3da3126f2aa1c77d6a561e84fa2ff0e6d1a8b8b0691.json#a1f53c391ccebed365bfd3da3126f2aa1c77d6a561e84fa2ff0e6d1a8b8b0691
- Evidence: Execution Log 002、T1–T2、clean-smoke.json，实际 SDK 与 IPC 的 13 项隔离观察及静态检查。
- Task fingerprint: 9ea76936550183eca61ccc9d5a3a9f75138f4a096790e804d789a924b4484dca
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在当前 Guard 浮窗使用 /clean 一次处置全部遗留的未知投递，无需逐条查看或确认。浮窗显示处置数量，清理后这些旧记录不再阻止显式恢复或重启。"
  },
  {
    "id": "t2",
    "description": "清理仅作用于当前有控制权的 Guard。保留投递历史及其结果未知的事实、配置和聊天。正在进行的投递及目标会话的真实等待仍按原约束处理。清理不重发旧指令或自动启动监督。"
  }
]
```
