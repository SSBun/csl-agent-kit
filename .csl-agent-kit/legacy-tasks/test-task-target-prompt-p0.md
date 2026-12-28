---
legacy: true
task_id: test-task-target-prompt-p0
reason: historical
source_sha256: e4aee94e7a397242cd0b8387ceb2de49c1932b4abcfdfa8acf41a3258dd4b0d3
---

# 验证目标确认提示词的两条 P0 规则

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 10:46)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/test-task-target-prompt-p0/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/test-task-target-prompt-p0/original.md)

```
# 验证目标确认提示词的两条 P0 规则

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 10:46) |
| Artifacts | [Artifacts](../artifacts/test-task-target-prompt-p0/) |
| Kind | Task |

## Target
- [x] T1: 单元测试覆盖会话实际注入的目标确认格式，包含固定标题、必填字段、按需范围和颜色回退。
- [x] T2: 单元测试覆盖普通确认仅含目标与一句问题，以及省略确认原因和内部工作流说明的指引。

## Plan

1. 在现有启动 Hook 测试中加入两个独立的 P0 用例，并将重构前的注入断言对齐当前入口。
2. 运行相关单元测试，并在临时副本中分别移除两条规则以确认用例会失败。

## Execution Log

### 001 — 复现重构后的旧断言失败

项目评测布局及 122 条既有固定候选用例通过离线校验。改动前单独运行现有启动契约测试，失败于已移至共享入口指导的任务激活断言。展示规范由 Pi、Codex 和 Claude Code 共同注入的契约链接加载，适合在同一测试入口验证这两项 P0。

### 002 — 验证两条 P0 的正常路径及失败路径

启动契约测试新增两个独立子用例，验证三宿主实际分发的提示词及其共享展示文档。单独运行启动测试共三项通过，另三项相邻的流程及模式检查通过。在临时副本中分别替换展示入口、完成条件标签、禁止解释的规则和单句问题要求，对应 P0 用例均失败，另一条均通过。完整 `test:agent-hooks` 共 113 项通过、12 项失败，后者用改动前的测试文件复现，包括脚本返回映射、内置规则措辞和 Commit Guard 的十种调用。未运行真实模型回放。

## Task Summary

**启动 Hook 单元测试** [tests](../../../tests/) 增加两条 P0 回归用例，并把同一启动场景的旧注入断言对齐到重构后的入口。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用既有启动测试和真实 Hook 分发结果，只增加两个独立子用例。 | 无新增运行依赖。 |
| 稳定性 | A | 三宿主注入检查通过，四个反向改动均触发预期失败，完整套件的 12 项失败已在改动前复现。 | 项目已有失败仍使完整 Hook 套件返回失败。 |
| 完整性 | A | 两条 P0 均覆盖正常和反向场景，新增测试进入 `test:agent-hooks`。 | 单元测试覆盖注入文本与规范，未验证模型生成的真实回复。 |

## Result

- T1: 格式用例通过三宿主真实分发检查，并核对字段、颜色及 Markdown 回退。替换入口或完成条件标签分别触发该用例失败。
- T2: 措辞用例验证注入文本和共享规范均要求结构化目标加一句问题，省略规则来源和确认原因。加入解释或增加问题分别触发该用例失败。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅修改既有 Hook 套件内的测试，无提示词或运行代码变更。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/test-task-target-prompt-p0/evidence/221dea2621a21353e0c3f8ee7ab7289c1747fa5ed0a9cd28cc301832c84ec168.json#221dea2621a21353e0c3f8ee7ab7289c1747fa5ed0a9cd28cc301832c84ec168
- Evidence: 执行日志 002，聚焦测试、反向改动及完整套件基线复现。
- Result clarity: 两条 P0 均有明确且独立的断言。
- Bounded impact: 只触及既有启动测试，沿用现有分发入口。
- Low risk: 测试变化可逆，无运行行为变更。
- Sufficient verification: 六项聚焦及相邻检查通过，四个临时改动命中预期用例，既有 12 项失败复现。
- Task fingerprint: b22ad6da006182b20314c9269acb25041aaa620df2f591eedc2879ca21287393

## Verification

- Passed: 最终测试文件与两份协议绑定快照，差异及语法检查通过。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "单元测试覆盖会话实际注入的目标确认格式，包含固定标题、必填字段、按需范围和颜色回退。"
  },
  {
    "id": "t2",
    "description": "单元测试覆盖普通确认仅含目标与一句问题，以及省略确认原因和内部工作流说明的指引。"
  }
]
```
