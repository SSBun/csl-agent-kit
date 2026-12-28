---
legacy: true
task_id: use-english-guard-prompts
reason: historical
source_sha256: 2152303ddf78e7f7b2373f48903a5d666c10cd84bbb568b5cb718e78ed3404ff
---

# 将 Guard 的内置模型提示词改为英文

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-10 12:22)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/use-english-guard-prompts/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/use-english-guard-prompts/original.md)

```
# 将 Guard 的内置模型提示词改为英文

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-10 12:22) |
| Artifacts | [Artifacts](../artifacts/use-english-guard-prompts/) |
| Kind | Task |

## Target
- [x] T1: Guard 在配置、聊天、自动唤醒与新一轮监督时，接收到的内置系统提示、工具指令和回合标记采用英文，用户输入和用户配置保留原文。
- [x] T2: 沿用现有中文界面、回复语言和命令兼容性。除无进展上限可配置外，沿用现有监督行为。
- [x] T3: 用户可以在 Guard 的可写聊天中用自然语言查询及调整该实例的连续无进展上限，包括设为正整数或取消这一项自动停止阈值。Guard 保存并回报实际生效值，未设置的实例默认保持两次。
- [x] T4: 修改上限不会自动启动、恢复监督或派发指令。继续按已结束的干预去重计数。完成、阻塞、目标等待或停止以及未知投递仍按现有规则处理。

## Decisions

用户确认在当前可写聊天中明确调整单个 Guard 的上限。使用 `noProgressLimit` 表示正整数上限，`null` 关闭这一项停止条件，旧配置缺少字段时默认两次。修改只保存设置，保留已有计数，新值自下一次有效报告参与判断。内置模型提示采用英文，用户配置、用户输入和现有中文界面与回复语言保留。

## Execution Log

### 001 — 英文提示和上限配置

在现有 Guard 配置工具、配置文件和查看入口加入阈值，同时更新报告判断。通过当前输入 ID 与原可写连接约束聊天修改。翻译配置、自动检查、人工聊天和新轮次的内置提示，并兼容旧聊天记录的中文输入标记。

### 002 — 隔离运行验证

在 Pi SDK 1.8.0 和本机确定性模型上，验证实际模型请求、配置工具、查看端查询和运行时报告。旧实例在两次停，调整后三次停，关闭后累计四次仍运行。有进展清零，手动投递与重复回执不重复计数。保留阻塞、完成、目标等待和未知投递逻辑。另在隔离 Pi 浮窗复跑原会话配置新轮次及手动派发，结果通过。原始驱动使用合成输入和本机模型，未运行项目测试套件。

## Task Summary

**Guard 运行时** [bin/guards](../../../bin/guards) 将模型提示改为英文，按实例保存和显示连续无进展上限，保持计数、恢复及投递规则。

**使用说明** [GUARDS.md](../../../pi/GUARDS.md) 和 [Guard 工具说明](../../../skills/meta/agent-guard/references/tool-contract.md) 记录可写聊天、直接配置、默认值及关闭上限的行为。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 复用 `guard_configure_supervision`、原配置文件、报告计数和状态查看；集中验证默认值、整数及关闭值。 | 已部署实例仍需加载新版运行时。 |
| Stability | A | [运行观察](../artifacts/use-english-guard-prompts/evidence/pi-observations.json) 验证旧配置、重启恢复、计数、目标等待、未知投递，以及当前可写查看端检查。 | 确定性模型不覆盖各真实模型的自然语言意图判断。 |
| Completeness | A | 观察配置、人工聊天、自动唤醒、已完成与新轮次的英文模型负载，验证两个变化后的实际运行时路径。 | 未加载业务 Guard、未运行项目测试套件。 |

## Result

- T1: 隔离 Pi SDK 实际模型请求中的配置、人工聊天、自动唤醒、完成和新轮次的内置提示及工具说明均为英文。工具负载输出证实用户输入和已保存配置保留中文原文，新旧输入标记均适用于历史。
- T2: 实际 `/status` 和配置事件仍显示中文，回复语言提示仍为中文，原会话开启新监督和手动派发回归通过。
- T3: 旧实例缺省为 2。当前用户直接输入将上限设为 3 与 null，配置事件、`/status`、inspect 和磁盘值一致。重启后保留值，非法数值及只读、旧输入和断开的原查看端均拒绝。
- T4: 旧配置两次停止、指定三次停止、关闭上限后四次仍开，重复及手动投递不计数，有进展归零。变更保留计数与启停。关闭时完成和 blocked 仍停，等待不跑模型，未知投递阻止恢复，目标停止保护经隔离 Pi 回归。
- Review gate: Passed — 独立第 01 轮无已确认问题。父会话复核实际差异与快照字节。合成运行覆盖工具和状态，未实测生产模型语义。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 涉及配置写入权限和监督停止阈值，需检查查看端、模型工具与运行时的边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/use-english-guard-prompts/evidence/156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579.json#156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579
- Evidence: T1 至 T4 与 evidence/pi-observations.json；Pi 1.8.0 SDK 和确定性本机模型。
- Task fingerprint: 7a9ed91cc491f19e9ab1c25bb97931c478f707e1d27d30409bdcbbf98b0783cb

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/use-english-guard-prompts/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/use-english-guard-prompts/evidence/156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579.json#156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579 | no blocking findings | 8531aeed293671d0fd56ee04338f90078799e21e711bde5a8f4de1f09b9c04b0 |

## Verification

- Passed: Pi SDK 1.8.0 合成模型实际负载和 IPC 验证 T1–T4。新轮次与手动派发回归、严格 TypeScript、Node 语法、skill-quality 及 Git 空白检查通过。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Guard 在配置、聊天、自动唤醒与新一轮监督时，接收到的内置系统提示、工具指令和回合标记采用英文，用户输入和用户配置保留原文。"
  },
  {
    "id": "t2",
    "description": "沿用现有中文界面、回复语言和命令兼容性。除无进展上限可配置外，沿用现有监督行为。"
  },
  {
    "id": "t3",
    "description": "用户可以在 Guard 的可写聊天中用自然语言查询及调整该实例的连续无进展上限，包括设为正整数或取消这一项自动停止阈值。Guard 保存并回报实际生效值，未设置的实例默认保持两次。"
  },
  {
    "id": "t4",
    "description": "修改上限不会自动启动、恢复监督或派发指令。继续按已结束的干预去重计数。完成、阻塞、目标等待或停止以及未知投递仍按现有规则处理。"
  }
]
```
