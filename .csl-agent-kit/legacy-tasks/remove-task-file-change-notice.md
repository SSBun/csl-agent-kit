---
legacy: true
task_id: remove-task-file-change-notice
reason: historical
source_sha256: c8d342dc435f5e741cbeabc0f6988f52da70a7861528578b46df0a9bf3da7cd3
---

# 移除任务文件变更系统消息

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 17:09)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-task-file-change-notice/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-task-file-change-notice/original.md)

```
# 移除任务文件变更系统消息

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 17:09) |
| Kind | Task |

## Target
- [x] T1: 移除创建或修改任务文件时发送系统通知的 Hook 注册。

## Plan

通过 Agent Hooks CLI 删除定位到的通知规则，再核对 Pi、Codex 与 Claude Code 的规则清单。

## Execution Log

### 001 — 定位通知入口

Pi 的规则清单显示 `global:notify-todo-changed` 为启用状态。该用户级规则在文件编辑工具结束后调用 `notify-todo-changed.js`。脚本检查旧版 `tasks/tasks/` 下创建或修改的 Markdown 记录，然后调用 macOS `terminal-notifier` 显示 `Task record changed`。内置规则清单没有此规则。

### 002 — 删除并核对规则

Agent Hooks CLI 删除了唯一引用通知脚本的规则。逐项比较变更前后的清单，Pi、Codex 和 Claude Code 各自其余 12 条记录完全一致。再次查询该规则时 CLI 返回 `Trigger not found`，同时确认规则文件已删除、脚本仍可读取。运行时每次分派事件都重新读取规则目录。未实测 macOS 通知，也未运行测试套件。

## Task Summary

**用户级 Agent Hooks** [规则目录](../../../../../../.csl-agent-kit/hooks/) 的 `global:notify-todo-changed` 注册已删除。CLI 保留原脚本。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 用现有 CLI 删除唯一规则，无需修改宿主或共享源码。 | 结论覆盖此 Hook 注册。 |
| 稳定性 | A | 三个宿主视图各自其余 12 条定义完全一致。分派器按事件重新读取规则。 | 未在各宿主实测桌面通知。 |
| 完整性 | S | `show` 返回找不到规则，规则文件不存在，匹配用户指定的通知入口已移除。 | 核验覆盖本机活动的 Agent Hooks 规则目录。 |

## Result

- T1: CLI 已删除 global:notify-todo-changed。三个宿主清单都没有这条规则，其余各 12 条记录逐项一致。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅删除一条非阻断型本机通知规则，后果范围有限，现有 CLI 可确定性验证。
- Snapshot: 本机用户规则 notify-todo-changed.md 已删除，脚本 SHA-256 0f25b6a1182e80b7f83414cca94227565488572bc71455ea56ec27b4b2896765。
- Evidence: Agent Hooks CLI delete、前后 list 比对及 show 回读。
- Result clarity: 规则说明及脚本调用 terminal-notifier 的路径均对应任务文件变更通知。
- Bounded impact: 仅移除一个用户规则文件。三个宿主的其他规则定义没有变化。
- Low risk: 该规则仅发送桌面通知，不阻止工具执行，原脚本保留。
- Sufficient verification: 核对三种宿主清单、规则文件路径、show 退出状态与保留脚本摘要。
- Task fingerprint: 88dfdf3f473fb390c93bd7fde23f25213cf9ec61490bbb99f50db698288f20cf

## Verification

- Passed: Pi、Codex、Claude Code 的清单均已移除此规则。show 返回 Trigger not found，规则文件不存在，原脚本仍可读取。未实测桌面通知，未运行测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "移除创建或修改任务文件时发送系统通知的 Hook 注册。"
  }
]
```
