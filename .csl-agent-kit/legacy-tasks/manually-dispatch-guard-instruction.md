---
legacy: true
task_id: manually-dispatch-guard-instruction
reason: historical
source_sha256: 04d159bcd03a03a13364b346be2f742d85e7d085b6af8c07c1f951a247b00009
---

# 从 Guard 会话手动向空闲目标派发指令

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 15:57)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/manually-dispatch-guard-instruction/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/manually-dispatch-guard-instruction/original.md)

```
# 从 Guard 会话手动向空闲目标派发指令

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 15:57) |
| Artifacts | [Artifacts](../artifacts/manually-dispatch-guard-instruction/) |
| Kind | Task |

## Target
- [x] T1: 用户能在 Guard 会话中明确指定要发的指令，在绑定目标空闲时立即投递一条带来源标记的消息，无需等待自动监督。
- [x] T2: 从 Pi 浮窗提交后，可结束这一个浮窗造成的等待并复查目标；真实的忙碌、等待用户、停止或未确认投递会阻止发送，并明确反馈原因。
- [x] T3: 手动派发保留用户指定的指令、记录接收或未确认的结果，原自动监督设置及任务授权不变。
- [x] T4: 可写查看端的当前用户用自然语言明确要求派发并提供指令原文时，Guard 可主动提交同一手动投递，无需命令或固定前缀。
- [x] T5: 当前用户明确要求传达自己的目标或限制时，Guard 可按需查公开进展并组织转述，将当条原要求及转述交给空闲目标，无需用户先拟好逐字指令。

## Scope

用户确认这是手动触发。从当前已绑定 Guard 的可写查看端发起一次明确投递，只接受仍空闲的目标。保留原自动监督机制和目标授权。验证用隔离 Pi 和本机模拟模型。

## Plan

1. 在 Guard 查看端识别明确的派发请求；Pi 浮窗交还焦点后提交同一次请求。
2. 由目标桥接验证当前查看者、目标状态与投递记录，沿用来源标记和接收回执。
3. 验证空闲、暂停的 Guard、各种目标等待、只读查看端和重复请求，更新使用说明并完成独立复核。
4. 补齐 Guard Agent 对自然语言派发的处理，使用已有目标投递路径，验证当前原文和可写连接约束。
5. 支持按同一条用户输入转述要求，保留原文范围，与旧原样发送及目标空闲检查一起复验。

## Execution Log

### 001 — 确认手动触发

用户接受在 Guard 会话内明确派发、只向绑定的空闲目标即时提交及保留原监督设置的目标。Pi 自定义浮窗的原生关闭会解除本次 UI 等待。采用同一可写查看者连接完成发送，目标桥接在实际提交时再验证等待状态和投递记录。

### 002 — 可写查看端派发与回执

查看端识别 `/send` 和「发给目标会话：」明确前缀。浮窗关闭后才提交，原可写连接保留至回执或报错。目标桥接复查查看者、空闲状态及未完成投递，按请求编号去重，接收到开始处理的回执才报告已接收。手动投递记录与自动监督的进展评估分开。通过原生 Pi 1.8.0、隔离目标和本机模拟模型确认多行原文、自然语言前缀和独立查看端、空闲投递、目标忙碌与独立等待或停止、只读和旧连接拒绝、重复请求和不明结果保护。自动监督暂停和计时分别验证保持，原自动投递和旧查看冒烟通过。语法、TypeScript 与 Guard 技能质量检查通过。未触发现实任务或运行项目测试套件。

### 003 — 自然语言触发使用相同投递入口

用户明确希望直接告诉 Guard Agent，无需记住命令。新版工具只在支持该能力的原可写查看端发起的当前人工轮次开放，验证输入编号和逐字指令，从同一查看端提交一次请求。人工消息与历史可以继续存在，派发授权不随历史或断开的客户端保存。查看端仍等关闭当前浮窗后由目标桥接判定空闲和接收。隔离 Pi 验证了普通自然语言、多行原文、锁定当前输入、防重复、断开查看端、目标忙碌及外部查看端。旧自动和显式命令入口回归通过。早期回归脚本等待旧的帮助文案，按新文案更新探针后，继续执行原有行为断言并全部通过。

### 004 — 根据当条要求组织转述

用户确认可直接说出预期目标，让 Guard 按需查看进度并将转述发给空闲目标。对同一手动工具增加可选的当前要求原文。转述携带可校验的原文摘录，目标按原要求和既有授权处理。保留当前输入与查看者检查、原样派发、目标状态、一次性回执和自动监督边界。隔离 Pi 与模拟模型观察到 Guard 先查到目标记录的断点，再向目标发送原要求及转述；旧输入内容无法授权本轮，目标忙碌被拒绝，原样与自动投递复验通过。类型、语法、空白和技能质量检查通过。未运行真实业务实例或项目测试套件。

## Task Summary

**Guard 查看端与执行器**在 [Pi 浮窗](../../../pi/lib/guard-chat.ts)、[Guard 客户端](../../../bin/guards/client.js) 和 [执行器](../../../bin/guards/daemon.js) 接收用户的手动派发请求，支持自然语言转述、原样派发和显式命令。**目标会话**在 [目标桥接](../../../bin/guards/bridge.js) 确认可写连接、目标空闲及投递回执。**使用说明**更新 [Guard 指南](../../../pi/GUARDS.md) 和技能工具契约。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 转述只在原工具增加可选的当前用户要求，复用查看端和投递。 | Pi 浮窗需要在关闭到回执之间保留连接。 |
| 稳定性 | A | SDK 核对进度读取、当前原文、重复、目标状态与回执，原样和自动回归通过。 | 使用本机模型替身，未核验真实模型的意图识别与表述质量。 |
| 完整性 | S | 可查进度并转述，也可原样发送；目标收到原要求及转述，既有条件各有观察。 | 已运行的 Guard 需要加载新版执行器。 |

## Result

- T1: Pi 1.8.0 原生聊天浮窗与独立客户端均投递并观察到目标开始处理。目标看到手动派发来源，普通聊天进入 Guard，自然语言明确前缀的多行负载原样送达。证据 manual-dispatch.json。
- T2: 原生浮窗完成提交后退出其等待。目标忙碌、另有 UI 等待、已停止、只读或失去写入权均拒绝。未知投递阻止后续提交。证据 manual-dispatch.json。
- T3: 接收和不明结果可回读；相同请求编号只发一次且不能借号改原文。自动暂停和原计时均保持，自动回归照常投递。证据 manual-dispatch.json 和 automatic-regression.json。
- T4: Pi 1.8.0 原生浮窗和独立查看端中，合成模型从自然语言调用手动派发，保留原文和接收回执。验证重复调用、陈旧输入、改写、关闭查看端及目标忙碌无投递，停用监督仍能派发，旧查看端无自然语言派发工具。证据 natural-dispatch.json。
- T5: Pi 1.8.0 隔离验证用户给要求无需逐字指令，Guard 读取目标已记录的断点后组织转述，实际目标收到原要求和转述，观察到接收和 settled 回执。引用旧输入及忙碌目标未派发。原样和自动路径复验通过。证据 restate-dispatch.json、restate-manual-regression.json 与 restate-automatic-regression.json。
- Review gate: Passed — 独立转述复核无确认问题。前后快照一致；真实模型的显式意图识别和转述质量仍未实践检验，模拟只证明流程及运行时边界。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 转述由模型组织并可能触发目标会话，需要核查当前输入授权、原要求和转述的边界，以及此前冻结的派发条件。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/manually-dispatch-guard-instruction/evidence/95d3999fcf17128d19b001e1b2dcfce49651e23621047659c5ae2160d938c7bc.json#95d3999fcf17128d19b001e1b2dcfce49651e23621047659c5ae2160d938c7bc
- Evidence: 隔离真实 SDK、只读目标状态与实际投递回执，当前原文和既有命令回归，类型、语法和技能质量。
- Task fingerprint: 3e887a865e1a72dbe32c94fe6a8b45bee04bf43d76264c1f066e6fe659648b13
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/manually-dispatch-guard-instruction/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/manually-dispatch-guard-instruction/evidence/baf96abe9662d926e2f65ff546ed98cf48233e932c72e215587edee224de6ed3.json#baf96abe9662d926e2f65ff546ed98cf48233e932c72e215587edee224de6ed3 | no blocking findings | 71028671f7b4ea43477f3aea744f2cab7116a04d5aad71f6bb8692e6eee1e73f |
| 02 | [Round 02](../artifacts/manually-dispatch-guard-instruction/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/manually-dispatch-guard-instruction/evidence/dad8398c707163cf3fc596071cd08f5dc4b01644b8a07748e2f024af36d56d97.json#dad8398c707163cf3fc596071cd08f5dc4b01644b8a07748e2f024af36d56d97 | no blocking findings | f5641782462bd0f662a40bc2b3ed4c4fa609ad508a4f573355aedb9eed28fa52 |
| 03 | [Round 03](../artifacts/manually-dispatch-guard-instruction/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/manually-dispatch-guard-instruction/evidence/95d3999fcf17128d19b001e1b2dcfce49651e23621047659c5ae2160d938c7bc.json#95d3999fcf17128d19b001e1b2dcfce49651e23621047659c5ae2160d938c7bc | no blocking findings | 3ef9681f80830413ec09ef98329ef97e83d0739f0b8a79d96b5193ccab3d9a6c |

## Verification

- Passed: 最终内容通过原生 Pi 1.8.0 隔离验证，原要求与转述接收、记录断点、陈旧要求与忙碌保护及原样和自动派发通过。语法、类型、差异空白及技能质量通过。未操作业务模型、业务 Guard 或运行项目测试套件。
```

## 范围

```
用户确认这是手动触发。从当前已绑定 Guard 的可写查看端发起一次明确投递，只接受仍空闲的目标。保留原自动监督机制和目标授权。验证用隔离 Pi 和本机模拟模型。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户能在 Guard 会话中明确指定要发的指令，在绑定目标空闲时立即投递一条带来源标记的消息，无需等待自动监督。"
  },
  {
    "id": "t2",
    "description": "从 Pi 浮窗提交后，可结束这一个浮窗造成的等待并复查目标；真实的忙碌、等待用户、停止或未确认投递会阻止发送，并明确反馈原因。"
  },
  {
    "id": "t3",
    "description": "手动派发保留用户指定的指令、记录接收或未确认的结果，原自动监督设置及任务授权不变。"
  },
  {
    "id": "t4",
    "description": "可写查看端的当前用户用自然语言明确要求派发并提供指令原文时，Guard 可主动提交同一手动投递，无需命令或固定前缀。"
  },
  {
    "id": "t5",
    "description": "当前用户明确要求传达自己的目标或限制时，Guard 可按需查公开进展并组织转述，将当条原要求及转述交给空闲目标，无需用户先拟好逐字指令。"
  }
]
```
