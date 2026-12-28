---
legacy: true
task_id: fix-guard-blocked-retry
reason: historical
source_sha256: ddb173adc28a1f3a8a6943355ebf32dfe3641f41f071b890e9ff11a251c5de01
---

# 修复 Guard 对阻塞任务的重试和无进展停机

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 14:48)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-guard-blocked-retry/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-guard-blocked-retry/original.md)

```
# 修复 Guard 对阻塞任务的重试和无进展停机

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 14:48) |
| Artifacts | [Artifacts](../artifacts/fix-guard-blocked-retry/) |
| Kind | Task |

## Target
- [x] T1: 在约定任务尚未完成时，Guard 每次到达约定的唤醒条件且投递通道可用，就按监督约定提示主 Agent 继续。Guard 无需评估主 Agent 的自然语言回复或判断任务能否继续；普通失败或业务阻塞报告不触发提前停机。
- [x] T2: 每次实际投递且结束的尝试只计一次。使用约定中的可核验进展记录与执行结果进行计数，不让 Guard 模型解读主 Agent 的回复。确认有进展时清零，连续无进展达到配置上限时进入 `need_attention`，显示原因并停止自动催办和定时唤醒。已确认完成则正常结束监督。
- [x] T3: 原监督约定、用户真实待确认、中止、进行中的投递、未知投递以及原任务的授权和操作限制仍然有效。只轮询、未送达或还在执行的尝试不计入无进展。催办不会自动重放前一次业务操作。

## Scope

先前只读诊断已完成。用户已确认由运行时按监督约定执行并按计数停机，普通催办不依赖 Guard 对主 Agent 自由文本的判断。只在隔离目标上验证实际投递。

## Plan

1. 普通定时和事件按已有投递入口发出监督约定，保留状态、去重和恢复断点校验。
2. 主 Agent 在送达的轮次内提交带证据的结构化进展。运行时在轮次结束时更新计数、完成状态和后续唤醒。
3. 验证反复失败到上限、真实进展清零、完成、旧投递保护和无 Guard 模型参与的普通催办。

## Execution Log

### 001 — 复核截图对应的 Guard 和投递

12 月 11 日 12:07:05，截图所示 Guard 的实际手动派发结束。到 12:46，保存的监督会话共记录 9 次自动唤醒，其中 6 次 `blocked`、3 次 `wait`，没有调用 `guard_target_prompt`。这些轮次读取的目标均为 `idle`、revision 484、`deliveryHold=false`。6 次 `blocked` 都引用了主任务报告的限流。12:48 本机现场记录仍为 `enabled=true`、`phase=sleeping`、无进展 0、上限 5，下一次检查 12:51。未改变现场 Guard 或目标状态。

### 002 — 定位重试、计数和状态分支

自动派发需要模型先报告 `continue`，由 `guard_target_prompt` 复查目标和实际投递条件。现场报的是 `blocked` 或 `wait`，没有走到派发入口。`idle` 来自主会话执行状态，任务阻塞来自报告文本，两者独立。最新已结束的手动派发不计入自动干预；监督反复看到的是已于 12 月 10 日 18:28 以 `progress=true` 计过的自动干预 `fd179a946632450eaf92`。`checkedWake` 与它一致，空轮询不会重复计数。

当前 `guard_report` 仅在 `complete` 时关闭监督；`blocked` 只记录报告，轮次结束后回到 `sleeping`。当前上限逻辑只禁用自动派发，保留定时观察。与 Git 基线比较，旧分支曾在 `blocked` 或到达上限时进入 `needs_attention`。同一 Guard 12 月 10 日的旧回执也显示 `blocked → needs_attention`。当前简化状态的任务记录和说明明确记载了「只停派发、继续观察」。因此有两处运行时行为要核对：可重试阻塞需选择 `continue`，不可自动处理及到达上限时需要改变监督状态和调度，单改前端不会改变结果。

### 003 — 用户修订监督规则

用户明确 Guard 始终按监督约定提示主 Agent 推进。普通业务阻塞或反复失败时也要继续催办，达到无进展上限才进入 `need_attention`。Guard 不应解读主 Agent 的自由文本来判断是否可以继续。此修订替代 002 的按可重试性分类和对业务阻塞提前停机的提议。

### 004 — 实现运行时催办与计数

普通唤醒由运行时经现有桥接派发路径提交固定继续提示，包含原目标、职责、完成条件和授权边界。主 Agent 用 `guard_record_progress` 记录累计已核验单元和具体证据引用，进展在实际轮次结束后生效。运行时用投递和版本记录去重，失败或无进展累计到上限后停止自动唤醒，完成回执结束监督。未知投递仍走现有阻塞或核对路径，实际旧账本未改动。

### 005 — 隔离验证

使用实际 Pi SDK 1.9.0、Guard 进程、Unix IPC 和本机模拟模型验证 12 项观察。主 Agent 的普通 `blocked` 文本和实际 503 都未让 Guard 提前停止。一次带证据进展清零，随后第五次无进展进入 `need_attention`，下个定时窗口和额外事件未派发。重启保留上限停机，显式恢复后结构化完成结束监督。正常催办期间 Guard 模型调用为零。实际目标待确认、正在处理的投递、未知投递及用户中止的保护均通过。严格 TypeScript、语法、技能质量（0 警告）及差异检查通过。未在原会话部署，未运行单元测试或项目测试套件。见[隔离证据](../artifacts/fix-guard-blocked-retry/evidence/retry-smoke.json)。

## Task Summary

**Guard 运行时**（[bin/guards](../../../bin/guards/)）直接调度普通催办，按托管投递与实际轮次结束记账，保留恢复保护及显式恢复语义。

**Pi 主会话及使用说明**（[pi](../../../pi/)）增加绑定到实际投递的进展记录工具，更新操作说明。[Guard 技能契约](../../../skills/meta/agent-guard/references/tool-contract.md)同步派发和停机规则。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 沿用已有调度、派发、账本及状态映射。普通轮次跳过 Guard 模型，用结构化记录更新计数。 | 新增主会话的进展记录工具；旧投递仍可进入单独的断点核对。 |
| 稳定性 | A | 实际 SDK、进程和 IPC 覆盖失败重试、去重、上限、完成及保护，语法和类型检查通过。 | 模拟业务证明由目标主 Agent 负责核对；未加载真实用户会话。 |
| 完整性 | A | 三项验收目标均有隔离场景观察，改动后的技能质量无警告。 | 独立审查待执行。 |

## Block

- Reason: 本次改动涉及自动派发和持久回执，需要独立只读审查。当前会话没有可用的独立只读审查调度工具。实现及隔离验证已固定到快照。
- Unblock when: 可用新上下文调度具有实际只读权限和工作区访问的审查者，按快照审查，再完成最终验证。

## Result

- T1: 实际主会话 8 笔送达尝试带约定、完成条件和权限范围；普通 blocked 与实际 503 均继续，期间 Guard 模型调用为零。
- T2: 结构化进展有效后清零。随后五笔无进展达到上限，实际状态 need_attention、原因、关闭自动唤醒，额外事件和一个定时窗口无新派发。重启保留，显式恢复后有效完成回执进入 completed。
- T3: 真实待确认、实际在途投递、隔离旧账本未知投递和目标用户中止均无额外派发或计数。催办使用新编号并要求主 Agent 采用已核验断点和原有权限。
- Review gate: Required — 当前自动投递与目标授权的改动需要独立只读审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 定时与目标事件现在直接派发，同步涉及目标授权、IPC、持久回执及跨进程停机与恢复。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-guard-blocked-retry/evidence/fc8bbc6fa0bae044cb5c6268a791330fa4c851b84e93a2b1cb96ce7e654613aa.json#fc8bbc6fa0bae044cb5c6268a791330fa4c851b84e93a2b1cb96ce7e654613aa
- Evidence: Execution Log 005、T1–T3 与 retry-smoke.json 的 12 项验证。
- Task fingerprint: 1ca47ef81046e7e9716bf9b9919e6446b10208bbf2199d2fc9d9dca7d4ef03ae
```

## 范围

```
先前只读诊断已完成。用户已确认由运行时按监督约定执行并按计数停机，普通催办不依赖 Guard 对主 Agent 自由文本的判断。只在隔离目标上验证实际投递。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在约定任务尚未完成时，Guard 每次到达约定的唤醒条件且投递通道可用，就按监督约定提示主 Agent 继续。Guard 无需评估主 Agent 的自然语言回复或判断任务能否继续；普通失败或业务阻塞报告不触发提前停机。"
  },
  {
    "id": "t2",
    "description": "每次实际投递且结束的尝试只计一次。使用约定中的可核验进展记录与执行结果进行计数，不让 Guard 模型解读主 Agent 的回复。确认有进展时清零，连续无进展达到配置上限时进入 `need_attention`，显示原因并停止自动催办和定时唤醒。已确认完成则正常结束监督。"
  },
  {
    "id": "t3",
    "description": "原监督约定、用户真实待确认、中止、进行中的投递、未知投递以及原任务的授权和操作限制仍然有效。只轮询、未送达或还在执行的尝试不计入无进展。催办不会自动重放前一次业务操作。"
  }
]
```
