---
legacy: true
task_id: compare-guard-subagent-architecture
reason: historical
source_sha256: b51dc36751346e39d0de17493950386077e6fa80da2312c2d4289400d365a2e5
---

# 比较 Guard 与 Pi 子 Agent 的执行架构

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-13 00:14)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/compare-guard-subagent-architecture/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/compare-guard-subagent-architecture/original.md)

```
# 比较 Guard 与 Pi 子 Agent 的执行架构

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-13 00:14) |
| Artifacts | [Artifacts](../artifacts/compare-guard-subagent-architecture/) |
| Kind | Task |

## Scope

只读比较当前工作区 Guard 与本机 pi-subagents 0.89.1；不部署或修改 Guard，不启动子 Agent，不更改前一份 HTML。

## Plan

核对启动、SDK会话、目标评估、触发与调度、通信、身份绑定和结束清理，输出比较结论；验证范围为静态源码，不执行测试或运行实例。

## Execution Log

### 001 — 当前实现核查

Guard TargetBridge 创建独立daemon进程，绑定主会话文件和会话ID，并建立owner实例、令牌和generation。daemon.initialize创建可持久化的AgentSession用于交互；自动目标评估由GuardCore发起evaluate_goal RPC，daemon经goal.evaluateGoal调用ModelRuntime.completeSimple，输入为目标、条件和公开证据。Core复核目标revision及阶段，决定完成、等待或投递；一次评估结束不销毁整个Guard。通信为Unix socket上的带请求ID JSON RPC及状态／投递账本，不是pi-subagents的requests/replies文件通道。

已对照pi-subagents子会话工厂与执行清理：本地前台使用同进程SDK会话，普通执行完成后dispose；后台另有runner。两者共享SDK建模概念，但Guard是独立的目标监督服务，无pi-subagents执行器依赖。

## Task Summary

本任务没有修改实现组件。只读分析覆盖Guard的bridge、core、daemon、goal、runtime及Pi入口，并对照本机pi-subagents会话工厂与执行器；证据保存在本任务artifacts。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 直接追踪必要调用，不创建演示进程、额外模型调用或架构改造。 | 只输出比较，不提出未授权实现。 |
| Stability | A | 关键差异有调用链、具体文件和当前源码身份支持，区分交互会话与completeSimple评估。 | 未运行Guard或子Agent实例，运行时配置差异未验证。 |
| Completeness | S | 共性、职责方向、会话/通信/ID/调度/生命周期和专用监督Agent定位均已核实。 | 结论限定当前本地源码与pi-subagents 0.89.1。 |

## Target
- [x] T1: 基于当前源码说明Guard与pi-subagents的共性、会话/执行/通信/生命周期差异，以及Guard是否可视为专用子Agent；不修改实现。

## Result

- T1: 已核对Guard与pi-subagents当前入口；Guard可视为专用监督Agent服务，独立daemon的交互会话加completeSimple目标评估、主会话Core调度/投递门控；与普通子任务在职责方向、存续、通信、身份及清理边界不同。结论基于源码，未运行实例。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 只读架构比较，仅修改任务记录与证据，不改变请求涉及的实现。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/compare-guard-subagent-architecture/evidence/7bb15a8132fb97778dc8527a6dddb689b2c9123adabfaf3bb0e353049eac18cd.json#7bb15a8132fb97778dc8527a6dddb689b2c9123adabfaf3bb0e353049eac18cd
- Evidence: Execution Log 001及evidence/comparison.json，保存10文件身份和结论范围。
- Task fingerprint: 36d955e7e805f3e1d45bf5a08d4c51d5d97deb30a4177012a156ee2a0c2caaba

## Verification

- Passed: 已沿GuardCore→evaluate_goal RPC→completeSimple→Core revision与阶段复核→投递链路追踪，并核对daemon创建SDK会话与stop清理；对照子Agent创建与dispose，未执行测试或实际部署。
```

## 范围

```
只读比较当前工作区 Guard 与本机 pi-subagents 0.89.1；不部署或修改 Guard，不启动子 Agent，不更改前一份 HTML。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "基于当前源码说明Guard与pi-subagents的共性、会话/执行/通信/生命周期差异，以及Guard是否可视为专用子Agent；不修改实现。"
  }
]
```
