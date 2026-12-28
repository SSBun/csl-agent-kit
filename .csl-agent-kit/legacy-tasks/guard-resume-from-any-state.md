---
legacy: true
task_id: guard-resume-from-any-state
reason: historical
source_sha256: 5ce2b6428d846e8f6eb9f9e1ca03cb549bf66a9df60f12382c4bbf811495752e
---

# 支持从任意 Guard 状态恢复监督

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-09 17:09)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-resume-from-any-state/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-resume-from-any-state/original.md)

```
# 支持从任意 Guard 状态恢复监督

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-09 17:09) |
| Artifacts | [Artifacts](../artifacts/guard-resume-from-any-state/) |
| Kind | Task |

## Target

- [ ] T1: 用户可在任意已有 Guard 会话状态下执行 /resume，重新激活该会话的监督；已在监督时重复执行保持正常监督。

## Scope

修改 Guard 查看端、浮窗命令提示和监督恢复入口，并列出全部会话内命令。沿用既有配置和身份校验，保留配置完整性、未决及未知投递保护；目标等待用户时启用监督但不代替确认。当前工作区已有其他 Guard 修改，本任务仅拥有本次增量。

## Plan

1. 贯通浮窗、查看客户端、主会话控制器和 daemon 的恢复行为。
2. 更新命令表，检查实际分支、语法及允许的验证。
3. 保存自检与内容快照，执行独立只读审查；能力缺失时保存具体阻塞。

## Decisions

用户已确认展示的完整目标，并要求以表格列出全部内部命令。`/resume` 恢复当前配置，`/restart` 只重启进程。缺失配置、关闭的目标及未决或未知投递不因恢复而消失。JavaScript/TypeScript 沿用当前文件风格；code-style SOP 没有这两种语言的独立参考。

## Execution Log

### 001 — 对齐与入口定位

用户确认从任意已有 Guard 状态恢复监督，并补充命令表。实际入口为 GuardChat → client 的 lifecycleAction → bridge 的 viewer_control → daemon resume。浮窗未补全 resume/restart，且 bridge 与 daemon 都将 waiting_user 拦下；Guard 浮窗本身会产生此状态。已加入命令提示，允许恢复到等待状态，保留未确认投递保护并更新说明。

### 002 — 自检与能力边界

`node --check` 已覆盖 client.js、bridge.js、daemon.js；TypeScript transpileModule 检查 guard-chat.ts 无诊断；`git diff --check` 通过。静态追踪确认：resume 不再由 waiting_user 拦截，首次配置走 activate，已启用返回原 phase/nextWakeAt，已禁用重置完成标记与无进展计数，停止的进程沿用既有新 generation 重启路径。bridge 已启用且非 stopped 时不额外改变 revision。未运行单元测试、项目测试套件或真实 Pi/Guard 交互验证，不能将静态路径当作全部状态的运行证据。用户要求的完整会话命令表已写入 GUARDS.md，旧部署命令单独标明适用范围。

## Task Summary

**Guard 运行时**（[bin/guards](../../../bin/guards/)）：查看端帮助显示 resume/restart；bridge 允许显式 resume 通过等待状态并避免无必要的 revision 变更；daemon 恢复保留正在处理的人工输入，已启用时保持轮次与计划，恢复时发布新状态，保留身份和投递保护。本任务仅拥有这些增量，不拥有文件内其他预存修改。

**Pi Guard 浮窗与说明**（[pi](../../../pi/)）：新增 resume/restart 补全条目及控制权限过滤，修正过时的恢复说明，并以表格列出会话命令及旧部署窗口命令。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 沿用现有 lifecycleAction、viewer_control 与 resume 入口，没有新增依赖或并行命令系统。 | 未知投递及配置完整性保护保留，没有声称可绕过这些前提。 |
| Stability | B | 三个 JavaScript 文件语法检查、浮窗 TypeScript 转译及差异格式检查通过；已追踪等待、运行中、已停止与身份校验分支。 | 未做真实运行验证；跨进程恢复与并发中的行为尚需独立审查及交互证据。 |
| Completeness | B | 恢复入口与完整命令表已修改。 | T1 的所有状态尚无真实运行证据，独立只读审查工具不可用，不能宣告完成。 |

## Block

- Reason: 恢复逻辑已修改，但真实 Pi/Guard 跨进程与并发行为尚未验证；本宿主没有实际 fresh/read-only 子 Agent 调度工具，无法完成 R2 必需独立审查。
- Unblock when: 提供可用的独立只读 Reviewer 调度能力，并取得当前修改在真实 Guard 会话中的恢复、重复恢复与关键保护验证证据；复核当前五个交付文件的内容后继续审查与最终验证。

## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 恢复入口横跨查看端、bridge 和 daemon，改变等待状态下的启用逻辑并涉及并发与投递保护，需独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-resume-from-any-state/evidence/41898efdf69a60e19d94d90b4e47e1e22ff12ca75867db7202893d336333ba48.json#41898efdf69a60e19d94d90b4e47e1e22ff12ca75867db7202893d336333ba48
- Evidence: Execution Log 002；JavaScript 语法、TypeScript 转译、diff 格式通过，真实运行证据缺失。
- Task fingerprint: 351a903637b1b44058c3e99d002ca5721e1019d898d6a4e11184440e011fcf1d

## Result

- Review gate: Required — 跨组件恢复逻辑需要 fresh/read-only Reviewer；宿主当前不提供调度工具。
```

## 范围

```
修改 Guard 查看端、浮窗命令提示和监督恢复入口，并列出全部会话内命令。沿用既有配置和身份校验，保留配置完整性、未决及未知投递保护；目标等待用户时启用监督但不代替确认。当前工作区已有其他 Guard 修改，本任务仅拥有本次增量。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在任意已有 Guard 会话状态下执行 /resume，重新激活该会话的监督；已在监督时重复执行保持正常监督。"
  }
]
```
