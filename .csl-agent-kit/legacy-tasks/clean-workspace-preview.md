---
legacy: true
task_id: clean-workspace-preview
reason: historical
source_sha256: 02cbc734a0f6a45c4ba0f6bd119d9bf4d749bf4a2790e966650e50d14b2153e3
---

# 工作区预览仅保留新版设计

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 19:08)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/clean-workspace-preview/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/clean-workspace-preview/original.md)

```
# 工作区预览仅保留新版设计

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 19:08) |
| Artifacts | [Artifacts](../artifacts/clean-workspace-preview/) |
| Kind | Task |

## Target
- [x] T1: 删除全部旧样例和旧渲染路径，仅保留三个新版场景并统一正式渲染，入口、编号、轮播与快捷键一致

## Plan

收敛三种模拟数据到同一入口，保留标题和分栏工具，核对渲染与快捷键。

## Execution Log

### 001 — 入口

旧分支仅预览和标题助手调用。保留标题格式，去掉旧场景、聚合渲染和默认 parallel。

### 002 — 核对

严格类型检查通过。模拟 179 列，补全只列 workers、integrating、attention。默认 1/3，Tab 依次至 2/3、3/3 再回首项，均为 7 行。旧名称返回提示。切换用量、140 列、定时播放及退出均正常。

## Task Summary

**预览清理** [工作区预览](../../../pi/extensions/csl-workspace-preview.ts) 仅保留三组数据，共用正式 ActivityView。保留正式标题布局助手。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 单一场景清单与渲染入口 | 仅三种场景 |
| 稳定性 | A | 类型与模拟按键核对 | 未使用物理终端 |
| 完整性 | A | 补全、轮播、旧名称与布局核对 | 未运行单元测试 |

## Result

- T1: 三个场景均用正式 ActivityView，模拟切换、轮播和旧名称提示通过
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 清理旧模拟数据和未使用布局
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/clean-workspace-preview/evidence/9b87069426a94c616073701bfec036838777a0d5ba0498f661d4eeb7004021d7.json#9b87069426a94c616073701bfec036838777a0d5ba0498f661d4eeb7004021d7
- Evidence: 日志 002
- Result clarity: 仅三场景
- Bounded impact: 仅预览及原标题助手等价提取
- Low risk: 无任务读写及运行调度
- Sufficient verification: 179 列模拟及正式面板渲染复核
- Task fingerprint: 3533400e221264ebe6e0e60971ada2e17fbbb7399d3d6448c3c698a77fba67ed

## Verification

- Passed: 严格类型及正式渲染模拟通过，未运行单测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "删除全部旧样例和旧渲染路径，仅保留三个新版场景并统一正式渲染，入口、编号、轮播与快捷键一致"
  }
]
```
