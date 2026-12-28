---
legacy: true
task_id: fix-task-target-presentation-after-contract-refactor
reason: historical
source_sha256: 7a25c6c7fea95e41ed099e0776ae5f082e377064244423d14c8ae5ebb97b1415
---

# 修正工作契约重构后的目标确认展示

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 10:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-task-target-presentation-after-contract-refactor/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-task-target-presentation-after-contract-refactor/original.md)

```
# 修正工作契约重构后的目标确认展示

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 10:25) |
| Artifacts | [Artifacts](../artifacts/fix-task-target-presentation-after-contract-refactor/) |
| Kind | Task |

## Target
- [x] T1: 需要确认目标时，使用固定标题 Task Target，按标准格式展示目标、完成条件及必要的范围。
- [x] T2: 普通目标确认只展示目标和一句简短确认问题。确认消息省略内部流程、规则来源和确认原因。

## Plan

1. 核对会话注入的契约和共享展示规范，定位两者之间的指引缺口。
2. 在确认入口补齐展示要求，通过注入输出和模拟回复验证格式与文案。

## Execution Log

### 001 — 确认目标并展示书签示例

用户确认修正目标，并要求查看模拟回复。已用截图中的书签行为展示彩色标准格式和单句确认问题。截图中的 Agent 使用了自由文本，并附上 Skill 名称、规则引文和例行进度说明。

### 002 — 定位启动指引缺口

当前 Pi 会话启动事件的契约输出包含省略确认原因的规则，但未直接指向共享展示规范，也未要求普通确认只包含目标和一个问题。共享规范已有布局、颜色、回退及措辞要求，因此只在启动契约补一条指引。现有资料无法确定截图会话具体加载了哪个版本。

### 003 — 补齐启动指引并核验注入

契约新增一条指向共享规范的指引，并限定普通确认回复的可见内容。相对 Skills 仓库基线 `6099c46`，删除新增行后，契约文本逐字一致。通过 Pi、Codex 和 Claude Code 的共同 Hook 分发入口，在隔离配置下验证默认确认和 SOLO 两种模式均输出新指引和正确的模式文本。共享展示链接可解析，Skills 发布入口检查、脚本语法检查、`git diff --check` 和 `skill-quality` 无失败。`skill-quality` 保留同样的 1926 估算 token 预算警告。已在本会话渲染书签示例，未运行单元测试、项目测试套件或新会话模型回放。

## Task Summary

**会话工作契约** [agent-hooks](../../../skills/meta/agent-hooks/) 直接指向标准目标展示规范，并规定普通确认回复仅由标准目标和一句问题组成。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 单条启动指引复用共享展示规范和现有注入脚本。 | 无新增运行依赖。 |
| 稳定性 | A | 通过共同 Hook 分发入口核验三个宿主的两种模式；基线契约逐字保留。 | 核验了注入文本，未观察新会话的模型输出。 |
| 完整性 | A | 注入文本覆盖固定标题、三个展示字段及回复长度边界，书签场景按标准格式渲染。 | 历史截图会话的注入版本未知。 |

## Result

- T1: 启动指引使用固定标题和本地化字段，指向有效的共享展示规范。三个宿主的分发输出均含该指引，书签模拟已用 Pi 渲染。
- T2: 启动指引将普通确认限定为结构化目标和一句问题，保留现有的省略原因规则。书签模拟无内部说明。未回放新会话模型输出。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 只加一条展示和措辞指引，既有契约逐字保留。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-task-target-presentation-after-contract-refactor/evidence/fa9fd319ef1f5c2f5e0d3b1ceefc17c9c3656658e29b60e41ba12a66f3258bf2.json#fa9fd319ef1f5c2f5e0d3b1ceefc17c9c3656658e29b60e41ba12a66f3258bf2
- Evidence: 执行日志 003。共同 Hook 分发入口六项检查、模拟渲染及 Skill Quality。
- Result clarity: 用户确认固定展示和单句确认两项交付。
- Bounded impact: 单条启动指引复用原规范，确认模式及其他入口保持原有实现。
- Low risk: 影响仅限可逆的回复措辞及展示。
- Sufficient verification: 共同 Hook 分发入口确认六个宿主与模式组合，链接可读，当前会话进行彩色模拟。
- Task fingerprint: 168d0183e42e9b1c568d44cabb8afebbfe97c7f9d72cd6dc72eeb19438428030

## Verification

- Passed: 内容快照、两仓差异格式和协议链接核验通过，核验范围为源码注入和本次模拟。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "需要确认目标时，使用固定标题 Task Target，按标准格式展示目标、完成条件及必要的范围。"
  },
  {
    "id": "t2",
    "description": "普通目标确认只展示目标和一句简短确认问题。确认消息省略内部流程、规则来源和确认原因。"
  }
]
```
