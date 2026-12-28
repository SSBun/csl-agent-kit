---
legacy: true
task_id: start-guard-supervision-from-message
reason: historical
source_sha256: c2a6a20a91056c8d5104f26c41428471824855f141fe55762ce1dc350234650c
---

# 补齐 Guard 配置提示并支持通过聊天启动监督

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 15:43)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/start-guard-supervision-from-message/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/start-guard-supervision-from-message/original.md)

```
# 补齐 Guard 配置提示并支持通过聊天启动监督

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 15:43) |
| Artifacts | [Artifacts](../artifacts/start-guard-supervision-from-message/) |
| Kind | Task |

## Target
- [x] T1: 主会话 Agent 在 Guard 进入待配置状态前告知用户仍需提供哪些必要配置，已提供的信息和可用默认值不重复询问。
- [x] T2: 配置齐备后，用户在 Guard 聊天中发送明确启动监督的普通消息，Guard 即开启持续监听并反馈实际状态，无需另输 start 或 resume。
- [x] T3: 单次手动派发与持续监听保持独立；已发起的启动请求遇到正在处理的手动派发时有明确状态，并在该次投递确定结束且目标允许后完成启用。用户暂停、停止、待确认和未确认投递的保护仍有效。

## Plan

1. 在主会话部署入口说明缺项，在 Guard 启动前显示实际缺项和就绪状态。
2. 用现有可写聊天入口识别明确启动消息，沿用目标桥与投递账本。将首次启动等待绑定到当前 Guard 执行代次，保留暂停、主会话确认及未知结果保护。
3. 通过隔离 Pi SDK 和投递场景核对结果，检查技能包并保留独立审查所需证据。

## Decisions

用户确认完整显示的 Task Target。首次就绪和等待投递分别显示。将启动意图限制为独立的明确消息。自动监督仍依据实际目标状态和配置计划运行。

## Execution Log

### 001 — 截图与当前行为

截图显示完成条件更新后 Guard 仍处于 Setting up，目标会话报告启动请求被正在执行的手动投递拦截。当前源码的手动派发只写入单次投递，首次激活才保存 setupRequired 为 false 并启用调度。主会话恢复入口会在同一 Guard 有进行中的投递时拒绝请求。可写 Guard 聊天已识别「启动监督」等固定措辞，配置提示仍要求 /start。截图对应进程的调用日志与实际加载版本尚未核对，以上为当前源码与截图的对照。

### 002 — 首次启动与等待投递

创建前提示列出必填项，已保存的待配置 Guard 由同一校验计算缺项和就绪状态。常用的独立聊天请求直接交给可写查看端提交。当前 Guard 暂存首次启动请求，通过目标桥读取真实投递状态，确认投递结束且目标空闲后启用。暂停、停止和换代清除等待。投递结果未知或无法确认目标连接时取消等待。兼容旧命令，现有监督的恢复与已完成后开启新轮次沿用原路径。Node 语法、差异格式和 agent-guard 技能质量检查已通过，隔离运行观察待完成。

### 003 — 隔离运行复验

通过 Pi SDK 1.9.0 的实际 TUI、Guard daemon、查看端和 Unix IPC 核对创建前提示、缺项、配置就绪、自然语言启动和实际定时唤醒。用隔离目标适配器驱动手动派发、接收、结束和用户等待，验证待启动在目标空闲后自动启用。暂停、停止和换代、目标中止、未知投递、只读端和非启动消息的保护通过。原 `/start` 及主会话的首次 `resume` 入口通过。

定时观察第一次放在共享目标中止之后，断言仍在运行失败。共享目标中止确实暂停其全部 Guard。将定时观察移到中止之前后，定时与中止各自的预期通过。观察使用本地模型替身和隔离数据根，未修改生产 Guard，未运行单元测试或项目测试套件。Node 语法、Pi 扩展严格 TypeScript、差异格式和 agent-guard 技能质量检查通过。证据见[隔离运行观察](../artifacts/start-guard-supervision-from-message/evidence/observations.json)。

## Task Summary

**Guard 运行时**（[bin/guards](../../../bin/guards/)）使用共享字段检查计算配置就绪。启动请求通过当前可写查看端提交，遇到进行中的投递时依据目标桥的账本等待，并在目标空闲时启动。取消、换代和结果未知均阻止旧请求重放。

**Pi Guard 界面与说明**（[pi](../../../pi/)）在交互创建前说明必填项，在浮窗和状态栏显示配置就绪与启动等待，记录普通消息入口及等待行为。

**Guard 技能**（[agent-guard](../../../skills/meta/agent-guard/)）在主会话部署指引和工具契约中明确缺项沟通、默认值、聊天启动与投递保护。

**验证证据**（[evidence](../artifacts/start-guard-supervision-from-message/evidence/)）保留隔离观察脚本和结构化结果。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 沿用现有可写聊天、目标状态和定时调度，复用同一必填项检查。 | 等待启动需要在 daemon、目标桥和查看端分别处理状态；JavaScript 与 TypeScript 沿用相邻代码风格。 |
| 稳定性 | A | 隔离 Pi TUI、实际 Guard 进程与 Unix IPC 核对首次启动、暂停和未知投递保护。静态检查通过。 | 目标工作和模型响应使用隔离替身，截图对应实例未更新。 |
| 完整性 | A | 三项 Target 均有入口和行为证据，旧启动命令保留。 | 主 Agent 自然语言部署提示由技能和工具描述约束，其真实模型对话未验证。 |

## Block

- Reason: 源码改动、隔离行为观察及静态检查已固定。当前 Pi 会话没有可调度的新上下文、只读独立审查能力，必需的独立审查尚未执行。
- Unblock when: 独立只读 Reviewer 能访问已固定的源码快照及隔离证据，并完成审查。若有确认的发现，修复和复查后执行最终验证。

## Result

- T1: Pi 1.9.0 实际名称输入框在 Guard 定义创建前列出三项必填配置和默认计划。可写查看端逐步核对时只报剩余缺项。主 Agent 对话入口由 guard_manage 描述与 agent-guard 技能给出缺项先沟通、已有信息和默认值直接沿用的指引，已静态核对，未调用真实主模型。见 observations.json。
- T2: Pi 1.9.0 实际浮窗与隔离 SDK/IPC 从已齐配置经普通中文消息启用监督，返回实际回执。独立观察确认计划实际触发下一轮。只读、引用、提问和否定消息不触发。原 /start 仍可用。见 observations.json。
- T3: 实际查看端、Unix IPC、Guard daemon 与隔离目标适配器观察到手动派发后监督保持关闭。明确启动遇到 observed 投递时进入 start_pending，settled 后仍等待真实等待状态解除，空闲后自动启用。原指令只发送一次。暂停、停止重启、目标中止和 unknown 取消启动，首次主会话 resume 同样可等待。见 observations.json。
- Review gate: Required — 修改跨进程启用流程与投递保护，需要 fresh/read-only 独立审查。当前 Pi 会话工具清单未提供具备新上下文、只读工具和工作区访问的审查调度。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 首次启用横跨可写查看端、Guard daemon 和目标桥，等待中的命令能改变调度状态，需要独立核对暂停、中止、旧版本和未知投递保护。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/start-guard-supervision-from-message/evidence/e02697fa8ce1225da37258ea208c3fcfec105b2634dc7871fe6a68fb04c0b958.json#e02697fa8ce1225da37258ea208c3fcfec105b2634dc7871fe6a68fb04c0b958
- Evidence: observations.json 的 10 项隔离观察、T1–T3 证据、Node 语法、严格 TypeScript 和技能质量检查。
- Task fingerprint: 5fa2ba5da4630a4be01ad6dff2b24914c925411748b200fc0817d34d6a2ba5b4
```

## 目标

```
[
  {
    "id": "t1",
    "description": "主会话 Agent 在 Guard 进入待配置状态前告知用户仍需提供哪些必要配置，已提供的信息和可用默认值不重复询问。"
  },
  {
    "id": "t2",
    "description": "配置齐备后，用户在 Guard 聊天中发送明确启动监督的普通消息，Guard 即开启持续监听并反馈实际状态，无需另输 start 或 resume。"
  },
  {
    "id": "t3",
    "description": "单次手动派发与持续监听保持独立；已发起的启动请求遇到正在处理的手动派发时有明确状态，并在该次投递确定结束且目标允许后完成启用。用户暂停、停止、待确认和未确认投递的保护仍有效。"
  }
]
```
