---
legacy: true
task_id: guard-chat-command-autocomplete
reason: historical
source_sha256: 01c8162119422600fa51886f32e59289cde1718d7e295169a045a63d7b41c312
---

# 为 Guard 聊天浮窗添加命令补全和参数提示

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 14:24)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-chat-command-autocomplete/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-chat-command-autocomplete/original.md)

```
# 为 Guard 聊天浮窗添加命令补全和参数提示

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 14:24) |
| Artifacts | [Artifacts](../artifacts/guard-chat-command-autocomplete/) |
| Kind | Task |

## Target
- [x] T1: Guard 聊天浮窗在输入 / 或命令前缀时显示匹配的可用命令，可用键盘选择并补全。
- [x] T2: 空输入提示如何查看命令，选中需要参数的命令后显示参数占位提示，提示文字不会被当成输入或发送。
- [x] T3: 普通聊天、手动派发和现有 Guard 命令的执行规则保持一致，选中补全项不会直接执行命令。

## Scope

用户接受 Guard 浮窗内现有命令的补全、空输入提示和参数占位。选中只填命令，保留聊天和派发。附带只读核对用户反馈的 Guard 执行现象。

## Plan

1. 使用 Pi 编辑器的原生菜单完成前缀匹配和选择，绘制独立于草稿的参数提示。
2. 验证普通输入和选中不会误派发，确认命令执行和自然语言派发回归，更新指南。

## Execution Log

### 001 — 区分补全与提交

用户确认补全目标。复用 Pi 原生 Editor 菜单，在浮窗里选中命令仅更新草稿。空输入和参数提示只绘制在界面中，依据写权限和配置状态显示适用项。附带现场只读核对确认两条启动类文字都进入 Guard 模型对话，而旧 Guard 已完成初始配置，现有恢复入口由目标会话处理，现场未执行任何控制。

### 002 — 原生交互和回归验证

用 Pi 1.8.0 实际 TUI 核对空输入、斜杠与前缀匹配、方向键／Tab／Enter、Esc、输入与参数提示分离、只读菜单和窄窗口。选中 `/start` 后监督保持关闭，显式提交后可启动。`/schedule` 用真实参数仍正常保存。复验普通聊天、主草稿隔离和自然语言手动派发，并通过严格 TypeScript 与差异空白检查。测试使用隔离进程和本机模拟模型，未运行项目测试套件。现场 Guard 的最后两条启动文字均记录为 settled，但自动监督未开启，目标查到在运行中。

## Task Summary

**Guard 浮窗**在[聊天编辑器](../../../pi/lib/guard-chat.ts)加入原生命令选单和仅供显示的参数占位。**Guard 指南**增加[补全和提交按键说明](../../../pi/GUARDS.md)。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 使用现有 Editor 菜单和绘制结果，覆盖回车与浮窗焦点，不引入执行器或连接变化。 | 首次启动和只读状态需要从现有查看端快照读取。 |
| 稳定性 | A | 隔离 Pi 的原生命令键、参数和自然语言派发验证通过，窄屏可见选中项。 | Pi 1.8.0、模拟终端与模型；未操作真实业务 Guard。 |
| 完整性 | S | 斜杠匹配、选择后草稿、两类视觉提示、无意外提交和原聊天回归均有观察记录。 | 当前 Pi 会话需重新加载扩展。 |

## Result

- T1: Pi 1.8.0 原生交互验证斜杠、前缀匹配、方向键、Enter、Tab、Esc、只读列表及窄屏所选项。证据 command-completion.json。
- T2: 在输入和参数提示出现的同时，读取草稿只含用户内容或命令和分隔空格。实际 JSON 参数仍正常保存。证据 command-completion.json。
- T3: 选中 `/start` 当回车仅修改草稿，显式提交才启用；普通聊天和目标会话隔离保留，同一源码上独立跑过自然语言派发。证据 command-completion.json 和 natural-dispatch-regression.json。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 在 Guard 浮窗 UI 复用原生补全与视觉占位，命令执行层没有变动。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-chat-command-autocomplete/evidence/ea3f638a8ed8c4446fdb23b45d53e3bb5ab04fa983e9891cebd39b04220c035c.json#ea3f638a8ed8c4446fdb23b45d53e3bb5ab04fa983e9891cebd39b04220c035c
- Evidence: Pi 1.8.0 实际 TUI 及隔离 Guard、模拟模型，严格 TypeScript 和差异空白检查。
- Result clarity: 明确限定前缀与虚拟参数展示，回车选中与另一次提交可观测。
- Bounded impact: 本轮仅改浮窗编辑器和一个指南段落，底层权限、任务控制及投递实现不变。
- Low risk: 补全只更改草稿，复用既有按键和提交保护，实际 IPC 命令提交仍经原权限校验。
- Sufficient verification: 真实编辑器输入证明完成、取消、禁止误发、窄屏、只读限制、实际参数与自然语言派发。
- Task fingerprint: d4815543aa912107812159d2a7afd62050691fad464caa1e819873d8fbddc42d

## Verification

- Passed: 最终工作区内容与两项隔离结果一致，类型和空白检查通过。未运行项目测试套件。现场问题通过只读输入与状态核对。
```

## 范围

```
用户接受 Guard 浮窗内现有命令的补全、空输入提示和参数占位。选中只填命令，保留聊天和派发。附带只读核对用户反馈的 Guard 执行现象。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Guard 聊天浮窗在输入 / 或命令前缀时显示匹配的可用命令，可用键盘选择并补全。"
  },
  {
    "id": "t2",
    "description": "空输入提示如何查看命令，选中需要参数的命令后显示参数占位提示，提示文字不会被当成输入或发送。"
  },
  {
    "id": "t3",
    "description": "普通聊天、手动派发和现有 Guard 命令的执行规则保持一致，选中补全项不会直接执行命令。"
  }
]
```
