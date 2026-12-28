---
legacy: true
task_id: make-guard-drive-goal-to-completion
reason: historical
source_sha256: fc88d56c12659751dc27ce7e1c33f5fd1d346afddfa7c3085847f3131036698f
---

# 让 Guard 像目标监督者一样判断进展并继续派发

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 23:15)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/make-guard-drive-goal-to-completion/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/make-guard-drive-goal-to-completion/original.md)

```
# 让 Guard 像目标监督者一样判断进展并继续派发

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 23:15) |
| Artifacts | [Artifacts](../artifacts/make-guard-drive-goal-to-completion/) |
| Kind | Task |

## Target
- [x] T1: 变更 Guard 配置才要求再次确认。普通问答和读取主会话直接回复，在已授予的任务范围内明确要求派发或控制时直接处理并回报结果。
- [x] T2: 主 Agent 正常结束且目标尚未达成时，Guard 用公开结果核对完成条件，按已获授权和设定的时机给出具体下一条指令。Guard 持续检查，直到能用证据确认完成或确有需要用户处理的阻碍。
- [x] T3: 继续循环保留真实用户确认、显式中止或暂停、纯定时派发设置和投递去重。没有进展时避免反复发送同一句催促。
- [x] T4: 用户只需在 Guard 聊天中说明 Goal。Guard 从明确的目标提取可核验的完成判据并复述确认，目标不足以判断完成时只问缺失点。已有明确的完成条件和用户限制仍适用。

## Scope

修复 Pi Guard 自然语言确认及主动监督，在隔离的本地任务验证。截图中的业务 Guard 与主会话未修改、重启或恢复。

## Decisions

Goal 是用户唯一需要说明的监督内容。一次设置提案展示目标及从中提取的完成判据，需要时包含启动监督。仅设置变更走第二次确认，直接操作经过现有控制权限。保留已有 Guard 的派发时机，新建且使用默认事件的 Guard 接收定时和主会话结束事件。仅观察的事件可以核验证据，并将派发留到允许的时机。

## Execution Log

### 001 — 融合目标配置和完成判据

用户确认参照 Goal 模式，每轮由 Guard 核对完成证据并决定下一步。用户明确可只提供 Goal。实现一次配置提案显示 Goal 与可验证的完成判据，普通问答与明确已授权的派发直接处理。

### 002 — 接通目标评估与继续派发

主会话结束后由 Guard 模型评估公开证据。送达证据通过当前版本、目标状态与投递账本再次检查。完成与阻碍要求当前历史中可引用的真实片段。无进展时拦截重复指令并保留已有无进展上限。实际暂停和停止终止待处理的监督评估。

### 003 — 隔离验证

Pi 1.9.0 与真实本地 Guard 进程验证仅输入 Goal、一次配置确认、查询和明确派发无需再确认、收到对话式问题仍能继续、实际文件写入与读回之后才完成。另验证纯定时派发、真实用户确认、显式中止、相同指令去重、无证据完成拒绝与阻碍回报。TypeScript、Node 语法、Guard 技能质量和空白差异检查通过。未运行项目测试套件。[验证记录](../artifacts/make-guard-drive-goal-to-completion/evidence/observations.json)

## Task Summary

**Guard 运行时** [Guard](../../../bin/guards/) 从 Goal 配置与公开证据构造评估，在维持主会话限制下按结果下达下一条指令或结束监督。查看端的确认应用于配置变更。

**Pi 入口与使用说明** [Pi](../../../pi/) 使用 Goal 作为设置入口，提供带稳定编号的公开结果。同步 [Guard 技能](../../../skills/meta/agent-guard/) 对确认、触发时机与核验的说明。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 沿用 Guard 现有模型、状态与投递，集中实现 Goal 评估。 | 新增结构化评估结果与引用校验，旧配置按既有事件时机运行。 |
| Stability | A | 真实 Pi 与 Unix IPC 验证语义设置、正常收尾后推进、真实确认和中止、去重与证据。 | 隔离模型夹具提供确定性决策，线上模型判断质量尚未观测。 |
| Completeness | S | 四项验收都有隔离记录，实际核对文件与完成决定。 | 当前业务会话尚未加载新版。 |

## Block

- Reason: 当前会话缺少可调度独立新上下文并限定只读的 Reviewer。实现、隔离运行和固定快照已核对。
- Unblock when: 独立只读 Reviewer 可核对当前快照和证据，并根据审查结果完成最终核验。

## Result

- T1: 隔离 Pi 1.9.0 查询主 Agent 最新回复直接返回，明确派发只提交一次，配置提案在确认前未写入。见 observations.json。
- T2: 真实 Guard 在目标只问是否继续后判定未完成并下达具体指令，主 Agent 写入和读回文件，Guard 引用公开证据后完成。另验证有证据的阻碍触发暂停。见 observations.json。
- T3: 隔离实际确认框及目标中止保持派发约束，纯定时模式观察结束事件但不派发。重复指令只送达一次，无效证据不完成。见 observations.json。
- T4: 单条 Goal 产生可核验判据并随 Goal 确认，未要求额外填职责；含糊目标只回一条必要问题。见 observations.json。
- Review gate: Required — 审查目标评估、自动操作和用户持有边界。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 变更涉及模型决定自动续派、指令权限、用户确认和完成证据，需要独立核对。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/make-guard-drive-goal-to-completion/evidence/5a02c38028ab3bd3415cb1c8e9184ecaa5554dd1ef86f8156597b291c9222e94.json#5a02c38028ab3bd3415cb1c8e9184ecaa5554dd1ef86f8156597b291c9222e94
- Evidence: 复验真实隔离 Pi 1.9.0、进展与结束证据、确认和去重，另通过静态检查。
- Task fingerprint: 08a8ce382052eac3d18e56cc58b02efcd369c9928818301bf9a5ed146c6b3024
```

## 范围

```
修复 Pi Guard 自然语言确认及主动监督，在隔离的本地任务验证。截图中的业务 Guard 与主会话未修改、重启或恢复。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "变更 Guard 配置才要求再次确认。普通问答和读取主会话直接回复，在已授予的任务范围内明确要求派发或控制时直接处理并回报结果。"
  },
  {
    "id": "t2",
    "description": "主 Agent 正常结束且目标尚未达成时，Guard 用公开结果核对完成条件，按已获授权和设定的时机给出具体下一条指令。Guard 持续检查，直到能用证据确认完成或确有需要用户处理的阻碍。"
  },
  {
    "id": "t3",
    "description": "继续循环保留真实用户确认、显式中止或暂停、纯定时派发设置和投递去重。没有进展时避免反复发送同一句催促。"
  },
  {
    "id": "t4",
    "description": "用户只需在 Guard 聊天中说明 Goal。Guard 从明确的目标提取可核验的完成判据并复述确认，目标不足以判断完成时只问缺失点。已有明确的完成条件和用户限制仍适用。"
  }
]
```
