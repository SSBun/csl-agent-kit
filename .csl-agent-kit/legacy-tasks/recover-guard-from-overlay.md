---
legacy: true
task_id: recover-guard-from-overlay
reason: historical
source_sha256: bb72e9d1b79a6ef43130553c8af94844c12857dcb767a18cf9a2100ca5d52235
---

# 从 Guard 浮窗完成监督控制与故障恢复

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 13:32)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/recover-guard-from-overlay/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/recover-guard-from-overlay/original.md)

```
# 从 Guard 浮窗完成监督控制与故障恢复

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 13:32) |
| Artifacts | [Artifacts](../artifacts/recover-guard-from-overlay/) |
| Kind | Task |

## Target
- [x] T1: 用户可在 Guard 浮窗查看状态和配置，启动、暂停、恢复、停止、重启和立即检查监督，调整配置与计划，并手动派发。已停止的 Guard 可从同一浮窗恢复或重启，保留原 ID、配置和对话，并在浮窗看到实际结果。
- [x] T2: Guard 浮窗自身造成的等待不阻止重启或恢复；主会话真实的中止、待确认和运行中的投递仍按各操作的约束处理，并在浮窗显示可操作的阻塞原因。
- [x] T3: 遇到未知投递时，可在浮窗查看相关历史证据并完成结算。有可靠结束证据时可据此结算，证据不足时由用户核对并明确确认处置，保留投递记录，防止重复执行旧指令。

## Scope

修复现有 Pi Guard 浮窗及其查看端到主会话的控制链路，覆盖旧账本和已退出进程。验证使用隔离目标和本机模拟模型，保留生产 Guard、投递历史和其他任务的工作区改动。

## Plan

1. 沿用浮窗提交目标操作的路径，让重启在浮窗让出等待状态后执行，并在同一 Guard 浮窗中显示回执。
2. 让当前可控制的查看端查询和处置同一 Guard 的未知投递。核对主会话历史的接收和结束证据，保留用户确认和原始记录。
3. 核对浮窗已有操作的入口和说明，验证重启、恢复、旧账本、真实等待和投递权限。通过独立审查后完成。

## Decisions

用户确认完整修复目标。保留 Guard ID、会话和配置。单独处置一条未知投递，随后由用户明确恢复监督。代码沿用 JavaScript 和 TypeScript 既有风格，`code-style` SOP 无这两种语言的专用参考。

## Execution Log

### 001 — 对齐与复现证据

原截图中的浮窗重启被 `waiting_user` 拒绝，恢复被 `unknown` 拒绝。已用目标会话中的命令与截图、投递编号 `12c75ed9f082d4aaba0b` 互证。旧投递有接收和工具调用，账本无结束确认，Guard 进程已退出。当前工作区存在其他 Guard 源码改动，修复沿用当前实现。当前工具清单未提供可验证的独立只读子 Agent 调度，独立验证与实现可先继续。

### 002 — 浮窗控制与投递处置

重启沿用目标操作的浮窗收起机制，提交后重新打开同一 Guard，显示回执或错误，保留被拒绝的命令草稿。普通恢复不会清除主会话中止。未知投递先按 Guard 身份、执行代次和投递编号核对，再用绑定目标会话的当前历史判定结束证据。人工处置需要先核对再显式确认，保持结束结果未知和原账本记录。结算时保护正在执行的目标及正在监督的 Guard。处置与恢复分别发起。

### 003 — 隔离验证

Pi SDK 1.9.0 实际加载扩展，通过真实 Guard 进程、Unix IPC、GuardChat 组件和本机模拟模型完成 27 项观察。覆盖已有浮窗操作、重启回执与身份延续、独立主会话待确认和中止、待完成投递、旧账本带结束证据与只有部分进展、查看端权限、重复处置及不重放。两个 JavaScript 文件语法、匹配 Pi SDK 的 TypeScript 类型检查和 diff 格式均通过。没有运行单元测试或项目测试套件，未在原会话应用更新或处置用户的旧账本。详见[隔离验证](../artifacts/recover-guard-from-overlay/evidence/overlay-smoke.json)。

## Task Summary

**Guard 运行时与查看端**（[bin/guards](../../../bin/guards/)）复用主会话控制连接核对和处置旧投递，保护查看权和代次，保留结束证据或人工处置记录，给已停止 Guard 提供配置查询和恢复入口。

**Pi 浮窗和指南**（[pi](../../../pi/)）补充 `/deliveries`、`/resolve` 和停止后 `/status`，从同一浮窗重启并显示结果和失败草稿。以主会话当前分支的消息为投递核对证据，指南记录完整命令路径。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 延用已有目标操作、查看连接、串行控制及投递账本。新增两条查看端命令，共用 Guard 身份和权限检查。 | Pi 浮窗需让出等待状态，重启后会重新打开一次。 |
| 稳定性 | A | SDK、真实进程与 IPC 核对了目标状态保护、只读和跨 Guard 权限、上下文边界、重复处置与无旧消息重发。语法和类型检查通过。 | 对隔离实例进行了浮窗组件渲染和输入验证。用户原运行会话尚未加载更新。 |
| 完整性 | A | 三项 Target 均有实际观察。停止后的状态与恢复、失败回执、未知投递核对、明确处置及指南均已交付。 | 独立审查须由具备 fresh/read-only 能力的宿主执行。 |

## Block

- Reason: 当前 Pi 会话没有可调用的 fresh/read-only 独立审查调度能力。代码与隔离验证已固定在当前快照，必需的独立审查尚未执行。
- Unblock when: 能在新上下文中调度具备实际只读权限及工作区访问的独立 Reviewer。以当前快照开展审查，有发现则修复和复查，通过后再做最终验证。

## Result

- T1: 隔离会话的实际 GuardChat、SDK 和进程观察到查询、首次启动、暂停、恢复、停止、重启、立即检查、配置、计划及手动派发。停止后可查询。重启后同一浮窗显示回执，Guard ID、职责、计划和会话文件保留。见 overlay-smoke.json。
- T2: SDK 的浮窗等待释放后重启成功。独立的主会话确认、正在处理的投递和主会话中止分别阻止相应操作，原代次或停止状态保留，浮窗显示错误并保留重启草稿。见 overlay-smoke.json。
- T3: 主会话重载后的旧账本先阻止恢复。有边界内结束证据的记录结算并保留来源，部分进展保持未知，需先核对后确认才记录人工处置。只读和跨 Guard 修改拒绝。重复确认保留一条记录，明确恢复后旧指令未重发。见 overlay-smoke.json。
- Review gate: Required — 未知投递状态与生产控制链路的改动需 fresh/read-only 独立审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 跨 Pi 浮窗、主会话控制连接与 Guard 执行进程，修改授权检查、旧账本结算及跨代次恢复。错误处置可影响实际已派发工作，需独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/recover-guard-from-overlay/evidence/ef61a2ac44f6eb0395c945880b75472eadcce1b76a205787642dad24c6c93f08.json#ef61a2ac44f6eb0395c945880b75472eadcce1b76a205787642dad24c6c93f08
- Evidence: Execution Log 003；overlay-smoke.json 的 27 项观察；T1–T3；JavaScript 语法、SDK 1.9.0 类型及 diff 检查。
- Task fingerprint: 30e3a81ad34e369ec6f45cbfc56b6521bf9deae80f3b78096231cdcd0e72ef7c
```

## 范围

```
修复现有 Pi Guard 浮窗及其查看端到主会话的控制链路，覆盖旧账本和已退出进程。验证使用隔离目标和本机模拟模型，保留生产 Guard、投递历史和其他任务的工作区改动。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在 Guard 浮窗查看状态和配置，启动、暂停、恢复、停止、重启和立即检查监督，调整配置与计划，并手动派发。已停止的 Guard 可从同一浮窗恢复或重启，保留原 ID、配置和对话，并在浮窗看到实际结果。"
  },
  {
    "id": "t2",
    "description": "Guard 浮窗自身造成的等待不阻止重启或恢复；主会话真实的中止、待确认和运行中的投递仍按各操作的约束处理，并在浮窗显示可操作的阻塞原因。"
  },
  {
    "id": "t3",
    "description": "遇到未知投递时，可在浮窗查看相关历史证据并完成结算。有可靠结束证据时可据此结算，证据不足时由用户核对并明确确认处置，保留投递记录，防止重复执行旧指令。"
  }
]
```
