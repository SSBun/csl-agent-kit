---
legacy: true
task_id: configure-guard-in-chat
reason: historical
source_sha256: 074c9d7fc51a21b8811a7aef34723193c64955a38979d36b58c7dff6933d5db6
---

# 简化 Guard 创建并在会话内配置监督

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 19:04)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/configure-guard-in-chat/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/configure-guard-in-chat/original.md)

```
# 简化 Guard 创建并在会话内配置监督

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 19:04) |
| Artifacts | [Artifacts](../artifacts/configure-guard-in-chat/) |
| Kind | Task |

## Target
- [x] T1: 交互式 /guard create 仅收集名称并提供内置角色默认值，随后进入该 Guard 的会话，无需在创建前填写监督细节。
- [x] T2: 用户能在 Guard 会话中通过对话设置和核对目标、职责、完成条件及可选检查间隔。这些配置可继续编辑。
- [x] T3: Guard 只有在完成必要配置后经用户显式启动才开始自动监督，既有 Guard 与完整 JSON 创建入口仍兼容。
- [x] T4: 交互创建的 Guard 在普通对话中可核对和修改配置；询问继续或核对进度不会误停已开启的监督，自动唤醒仍可报告并投递。

## Scope

用户确认交互创建只填名称，使用内置 Session Guard 角色。配置和启动在同一个 Guard 对话中完成，默认五分钟。保留既有 Guard 与完整 JSON 创建入口。

## Plan

1. 复用真实 Guard 会话和直接用户对话工具，在未完成配置时关闭自动唤醒与继续提示。
2. 交互命令进入待配置会话，用户在会话中保存细节后显式启动。同步指南及技能契约。
3. 用隔离 Pi SDK、客户端和本机模型替身验证配置、保护、重连及旧路径，完成独立复核。

## Execution Log

### 001 — 确认创建与启动边界

用户确认两段式交互。现有部署草稿属于单个目标会话且本身没有模型对话。完整 JSON 创建立即启动自动监督。沿用隔离 Guard 会话，给交互入口创建持久待配置状态，自动监督由该会话的直接用户启动请求开启。

### 002 — 交互与持久边界

交互入口只问名称，使用内置角色并直达同一 Guard 浮窗。待配置标记随 Guard 保存。配置对话仅可保存当前用户给出的目标、职责、完成条件与计划。显式启动通过当前可写查看连接处理，校验必要字段和主会话状态。浮窗打开造成的等待继续生效，启动后要返回主会话才允许自动介入。旧 JSON、工具与 Rex 的现有部署入口维持原路径。

### 003 — 实际入口及兼容验证

通过真实 Pi 1.8.0 的原生交互入口、隔离 Guard daemon 和本机模拟模型验证名称后直达对话、设置计划、查询、拒绝缺配置和只读启动、拒绝陈旧输入、停止后恢复原配置会话、用户启动及原 JSON。首轮探针在上一请求尚未完成时提前发送回车，草稿按既有机制保留。改为等待可对话状态后复验通过。此前两套限定冒烟覆盖旧浮窗、暂停、恢复、CLI 和职责编辑，均通过。JavaScript 语法、严格 TS、Markdown 链接、空白与 `agent-guard` 质量检查通过。未运行项目测试或操作真实模型与业务 Guard。

### 004 — 启动后仍可在原会话编辑

首轮独立复核确认 TR-1。首次实现仅在待配置阶段开放目标和完成条件工具。现已使交互创建的 Guard 保留这项能力和直接读回入口，并校验本轮输入身份。隔离观察验证了启动后可修改并读回目标与完成条件、自动检查采用新值、暂停后编辑不会恢复监督，以及未启动时忽略主会话的事件唤醒。验证还观察到短计时器在浮窗等待期间不调用模型，返回主会话后才执行下一次检查。旧职责工具回归通过。类型、语法与技能质量检查通过。

### 005 — 现场人工对话误停

现场 Guard 已完成显式激活。主会话被浮窗暂时标记为 waiting_user 时，人工对话调用目标投递，被无自动唤醒的保护拒绝。人工轮次随后提交 blocked，关闭计时并进入 needs_attention。真实目标 inbox 没有投递。隔离 Pi 复现了同样的工具序列和计时关闭。现在交互创建的 Guard 在普通对话中只开放查看、配置和计划工具，监督结论和投递由自动唤醒处理。复验沿用同一脚本，人工询问后仍有计时，随后的真实计时轮次执行，既有查看、JSON 和职责路径通过。现场 Guard 未重启，保留用户自行选择何时恢复监督的控制。

### 006 — 人工对话超时也保留监督

现场换代后的下一条人工对话读状态三次、历史十九次，达到两分钟限制。人工轮次的通用失败处理误把监督停掉。隔离加速期限复现 needs_attention、disabled 和计时清空。现有 Guard 已配置、目标仍连接时，人工失败回到之前的状态并保留计时，原输入继续标为 unknown。状态查询提示优先使用 phase 与 lastResult，证据不足才读历史。复验观察到人工超时后计时轮次继续工作并成功报告，真正的自动轮次超时仍停止监督。现场实例未重启，超时输入未重发。

## Task Summary

**Guard 会话**在[Pi 创建命令](../../../pi/extensions/csl-guard.ts)和[Guard 运行时](../../../bin/guards/)增加待配置对话及显式启动。配置可在同一会话中逐项提供、核对和修订，完整 JSON 继续直接部署。**使用说明**更新 [Guard 指南](../../../pi/GUARDS.md)和技能工具契约。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用真实 Guard 会话、配置写入、独占连接和自动调度。 | JSON 和 Rex 仍各有已有入口。 |
| 稳定性 | A | SDK/IPC 验证重连、缺配置、只读和旧输入拒绝、计时与目标等待、人工超时保留计时、自动超时停止、暂停时配置与旧 JSON 兼容。旧查看和职责冒烟通过。 | 本机模型替身与加速截止时间，未重启业务 Guard。 |
| 完整性 | S | 名称后直接进入、启动前后均可修改和核对、显式启动和真实计时轮次均有观察证据。 | 当前已运行 Pi 会话需加载更新。 |

## Result

- T1: Pi 1.8.0 原生 TUI 收到名称即打开待配置会话，角色 Session Guard，默认 300 秒，取消名称未创建。证据 .csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/revised-setup-observation.json。
- T2: 经真实 Guard 工具分轮设置，启动后继续编辑目标和完成条件，读回保存值，下一次计时轮次使用新配置，暂停时修订保持暂停，恢复待配置的 Guard 复用原会话。证据 .csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/revised-setup-observation.json。
- T3: 待配置状态跳过主会话事件，拒绝只读或未齐配置的启动。用户启动才安排计时，浮窗等待内到期未调用模型，返回主会话后下一次计时调用本机模拟模型。完整 JSON 直接启动且旧浮窗、CLI 和职责更新行为已验证。证据位于 ��
- T4: 现场及隔离基线复现人工错误停机。修复后人工询问和期限触发均保留监督计时，失败输入记为 unknown，后续自动轮次能报告，原自动轮次超时保护继续。证据 chat-deadline-observation.json、automatic-deadline-observation.json。
- Review gate: Passed — 独立复核无确认发现，主会话核对复核前后快照，并在当前相同实现补做人工超时后下一轮自动报告、隔离投递和 settled 回执。真实模型减少翻页的效果尚未验证。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 人工与自动轮次失败的状态转移受执行器、计时和输入回执约束，延续独立复核。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/1ed813e96a99b91e69a37f6d7f6e7f7be79969d4113bc8645a1737a2d76c2ee3.json#1ed813e96a99b91e69a37f6d7f6e7f7be79969d4113bc8645a1737a2d76c2ee3
- Evidence: 现场与加速超时复现、两种失败模式的隔离验证、旧职责和查看回归，通过类型与技能检查。
- Task fingerprint: 36ce5a990da64d3a3a43152f23a11c3cb561e11fa76314c318f57c5c45b7f314
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/configure-guard-in-chat/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/e508f1b74119bf14a5e01ca6be586f178915a34f857818a19d34ff7de3d98f9c.json#e508f1b74119bf14a5e01ca6be586f178915a34f857818a19d34ff7de3d98f9c | findings | f0fb7505a976165dba9db4b201a00fc51520a1084ac8ba1dba5cd02a341f2093 |
| 02 | [Round 02](../artifacts/configure-guard-in-chat/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/995a3076e050482ad643e05af50c1272e656d03728c8630d396b51cc3c995858.json#995a3076e050482ad643e05af50c1272e656d03728c8630d396b51cc3c995858 | no blocking findings | 4a17c9fe45db19ed241eea704e24b492cdf0159b813043041427a764e9522e84 |
| 03 | [Round 03](../artifacts/configure-guard-in-chat/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/da3f93a64900b54aea885ce79c9ddcbc0ef52c017ed682728b52a1b3c3400cec.json#da3f93a64900b54aea885ce79c9ddcbc0ef52c017ed682728b52a1b3c3400cec | no blocking findings | 21ba1975f17dbcbfc7cb9c83f68e4b09fb43de01b550abc377e4b1e9ee93c824 |
| 04 | [Round 04](../artifacts/configure-guard-in-chat/reviews/round-04.md) | snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/1ed813e96a99b91e69a37f6d7f6e7f7be79969d4113bc8645a1737a2d76c2ee3.json#1ed813e96a99b91e69a37f6d7f6e7f7be79969d4113bc8645a1737a2d76c2ee3 | no blocking findings | 7a54938e56b78787e278ac7d008d57f861da559f50518ff81f5f7ad1dd807f42 |

## Verification

- Passed: 通过 Node 语法、严格 TypeScript、技能质量和空白检查。隔离 Pi 1.8.0 确认人工超时计时保留、下轮自动报告与投递、自动超时停止、原有 JSON 及职责兼容。使用加速超时与本机模型模拟，未重启现场 Guard 或运行项目测试套件。
```

## 范围

```
用户确认交互创建只填名称，使用内置 Session Guard 角色。配置和启动在同一个 Guard 对话中完成，默认五分钟。保留既有 Guard 与完整 JSON 创建入口。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "交互式 /guard create 仅收集名称并提供内置角色默认值，随后进入该 Guard 的会话，无需在创建前填写监督细节。"
  },
  {
    "id": "t2",
    "description": "用户能在 Guard 会话中通过对话设置和核对目标、职责、完成条件及可选检查间隔。这些配置可继续编辑。"
  },
  {
    "id": "t3",
    "description": "Guard 只有在完成必要配置后经用户显式启动才开始自动监督，既有 Guard 与完整 JSON 创建入口仍兼容。"
  },
  {
    "id": "t4",
    "description": "交互创建的 Guard 在普通对话中可核对和修改配置；询问继续或核对进度不会误停已开启的监督，自动唤醒仍可报告并投递。"
  }
]
```
