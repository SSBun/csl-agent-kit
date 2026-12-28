---
legacy: true
task_id: panel-plan-lines
reason: historical
source_sha256: 2ad22afc4e7124809c40ee07472a846e51fb54b0573a6681a141998085f8438f
---

# 在工作区面板左栏显示任务计划

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 19:14)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/panel-plan-lines/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/panel-plan-lines/original.md)

```
# 在工作区面板左栏显示任务计划

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 19:14) |
| Artifacts | [Artifacts](../artifacts/panel-plan-lines/) |
| Kind | Task |

## Target
- [x] T1: 新版三个预览和正式聚焦任务展示计划内容，保留代理、主题及详情交互，不推测正式步骤状态

## Plan

- [x] 核对正式计划结构及预览数据
- [x] 在正式与预览面板共用计划展示
- [x] 核对阶段、宽度与点击位置

## Execution Log

### 001 — 数据源

预览仅传入标题和验收数。正式记录可能含 Plan 段落、勾选列表或无计划。使用已有 sectionsOf 读取，保留无计划时的原布局。

### 002 — 核对

179 列三种场景均为七行，分别显示并行、集成、阻塞。100、80、32 列模拟未超宽。真实任务勾选计划在原生容器中展示，点击三行均打开正确任务。已完成任务及主题点击正常。严格类型通过。

## Task Summary

**计划展示** [面板](../../../pi/lib/agent-activity.ts) 在任务标题下展示计划，预览状态来自场景，真实状态只取显式勾选。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用任务读取与正式组件 | 摘要按行显示 |
| 稳定性 | A | 类型和原生组件模拟 | 未实测终端 |
| 完整性 | A | 核对三场景及任务点击 | 文字计划不推断执行状态 |

## Result

- T1: 三场景均有步骤；真实勾选计划可见且点击打开详情，保留主题及代理。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 只读任务摘要增加可选展示字段
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/panel-plan-lines/evidence/3581a93d2797767a8413bdd872e419347f790a63b325907ec6718871dac0776d.json#3581a93d2797767a8413bdd872e419347f790a63b325907ec6718871dac0776d
- Evidence: 日志 002
- Result clarity: 计划状态来源明确，三场景各自独立
- Bounded impact: 复用现有计划区和详情入口，布局仅影响聚焦任务
- Low risk: 未改变写入、执行或状态语义
- Sufficient verification: 真实记录和模拟宽度、点击回归
- Task fingerprint: 7b789f15c36eaff7bbe2aa178da016d41c7a5b96d06c33531163b3174cefe8f6

## Verification

- Passed: 快照后严格类型与真实计划展示复核通过，未运行单测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "新版三个预览和正式聚焦任务展示计划内容，保留代理、主题及详情交互，不推测正式步骤状态"
  }
]
```

## 计划

```
[
  {
    "id": "s1",
    "description": "核对正式计划结构及预览数据"
  },
  {
    "id": "s2",
    "description": "在正式与预览面板共用计划展示"
  },
  {
    "id": "s3",
    "description": "核对阶段、宽度与点击位置"
  }
]
```
