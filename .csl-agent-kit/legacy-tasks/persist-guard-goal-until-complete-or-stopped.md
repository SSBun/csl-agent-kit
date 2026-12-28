---
legacy: true
task_id: persist-guard-goal-until-complete-or-stopped
reason: historical
source_sha256: 88fa7a8b43da1160cd1ae85003dd54dfc394608f9a7996cd933abcfb306833c5
---

# 让 Guard 持有 Goal 并持续指导主 Agent

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 23:52)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/persist-guard-goal-until-complete-or-stopped/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/persist-guard-goal-until-complete-or-stopped/original.md)

```
# 让 Guard 持有 Goal 并持续指导主 Agent

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 23:52) |
| Artifacts | [Artifacts](../artifacts/persist-guard-goal-until-complete-or-stopped/) |
| Kind | Task |

## Target
- [x] T1: 用户通过 Guard 聊天设定 Goal、讨论进度和调整做法。已确认 Goal 范围内的具体执行决策由 Guard 负责，可直接给主 Agent 发指令，无需用户逐步接力。
- [x] T2: Goal 只有经证据核验完成或用户明确停止时才结束。无进展、重复指令、模型或工具失败、暂时阻碍均保留 Goal。Guard 主动诊断、尝试已授权的替代做法或延时复查，并在条件允许时继续推进，避免重复无效派发。
- [x] T3: 保留用户设定的派发时机、实际审批、显式暂停或中止和投递去重。若某一步确实需要用户决定，Guard 在自己的聊天中说明，同时继续找已有授权内可推进的工作；依赖该决定的步骤等待条件满足。

## Decisions

Guard 的系统提示明确由 Guard 在已确认 Goal 内决定诊断、执行顺序、重试及替代方案。主 Agent 的对话式请示不改变委托的权限，需要真实批准的操作继续由现有机制处理。无进展阈值用于触发延时复查，不结束 Goal。复查保留允许的派发时机，拒绝无进展的重复指令。

## Execution Log

### 001 — 固化监督职责与恢复路径

按用户要求更新自动评估与 Guard 聊天共享的系统提示。评估失败、等待、已知阻碍、重复指令和达到无进展阈值时记录恢复状态，并递增复查间隔。连接几秒钟失效且所属 Pi 仍存活时保留 Guard。暂停、显式停止和目标核验完成分别清理待处理的复查。

### 002 — 隔离运行观察

Pi 1.9.0 和真实本地 Guard 进程确认系统提示到达模型。隔离观察验证不同做法后完成、模型暂时失败自动恢复、阈值复查、遇到外部条件持续观察、显式停止取消复查、实际用户等待及纯定时模式保护。Node 语法和差异空白检查通过。未运行项目测试套件或修改生产 Guard。[隔离观察](../artifacts/persist-guard-goal-until-complete-or-stopped/evidence/observations.json)

## Task Summary

**Guard 运行时** [Guard 组件](../../../bin/guards/) 为 Goal 监督加入持续推进的系统指令与有延迟的重评估，保存进展和阻碍的原因。目标桥继续校验真实审批、时机、投递身份和重复指令。

**Pi 使用说明** [Guard 指南](../../../pi/GUARDS.md) 更新无进展阈值、复查及 Goal 结束行为。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用已有心跳、触发计划、评估和投递账本，恢复状态独立于完成。 | 保留旧 daemon 的无进展上限判定以兼容此前的请求。 |
| Stability | A | 真实 Pi SDK 验证模型错误、无进展、重复指令、核验完成和显式停止。 | 不改动生产会话，宿主退出后不具备跨进程自动工作能力。 |
| Completeness | S | 三项验收都有运行观察，系统指令实际送达。 | 模型决策由隔离夹具提供，线上判断质量尚未验证。 |

## Block

- Reason: 当前 Pi 会话没有可调用的独立只读 Reviewer。实现、隔离运行和快照已经核对。
- Unblock when: 可调度独立只读 Reviewer 检查已固定的源码和验证证据。

## Result

- T1: Pi 1.9.0 验证 Guard 系统提示进入模型请求；目标只是问是否继续时 Guard 直接决定并发送具体下一步。见 observations.json。
- T2: 隔离 Guard 在重复和达到无进展阈值时分别延时后换方案并完成；模型短暂中断后自动恢复。外部阻碍保留 Goal 并复查，显式停止取消复查。见 observations.json。
- T3: 真实 Pi 确认拦截派发，纯定时规则保留，中止后暂停；旧或重复指令不重发，外部阻碍的说明记录到 Guard 活动。见 observations.json。
- Review gate: Required — 需要独立只读检查恢复、停止与派发边界。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 持续重试和进展阈值变更跨监督计划、重复投递和授权边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/persist-guard-goal-until-complete-or-stopped/evidence/9a00f2c16a30aacd4c5474fc7bdd82ac71873a55bee5e6039979a0d167bf6851.json#9a00f2c16a30aacd4c5474fc7bdd82ac71873a55bee5e6039979a0d167bf6851
- Evidence: 实际隔离 Pi 及 Guard 运行证明自动复查、确认和停止，Node 语法和差异检查通过。
- Task fingerprint: ff3787c05b13352532ff234cd52876dbb52853f115e6d8ab9cbf0196e3d8c0cf
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户通过 Guard 聊天设定 Goal、讨论进度和调整做法。已确认 Goal 范围内的具体执行决策由 Guard 负责，可直接给主 Agent 发指令，无需用户逐步接力。"
  },
  {
    "id": "t2",
    "description": "Goal 只有经证据核验完成或用户明确停止时才结束。无进展、重复指令、模型或工具失败、暂时阻碍均保留 Goal。Guard 主动诊断、尝试已授权的替代做法或延时复查，并在条件允许时继续推进，避免重复无效派发。"
  },
  {
    "id": "t3",
    "description": "保留用户设定的派发时机、实际审批、显式暂停或中止和投递去重。若某一步确实需要用户决定，Guard 在自己的聊天中说明，同时继续找已有授权内可推进的工作；依赖该决定的步骤等待条件满足。"
  }
]
```
