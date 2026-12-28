---
legacy: true
task_id: compact-task-status
reason: historical
source_sha256: 7a5a16ce2d5569c629779b88d0adedb27265d177683b3796f33a66fcdd51f540
---

# 精简常驻任务状态与下一步展示

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 19:39)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/compact-task-status/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/compact-task-status/original.md)

```
# 精简常驻任务状态与下一步展示

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 19:39) |
| Artifacts | [Artifacts](../artifacts/compact-task-status/) |
| Kind | Task |

## Target
- [x] T1: 常驻与预览仅显示当前运行任务、进度、全部运行中步骤和子任务及接下来最多两项，完整信息可在浮层查看

## Plan

- [x] 核对任务计划与子任务来源
- [x] 实现精简常驻视图和详情入口
- [x] 核对多项并行、待办上限与点击
- [ ] 完成复核

## Execution Log

### 001 — 数据边界

当前任务记录有 Plan 和 Children，普通未勾选项不表明正在运行。读取显式状态和已关联子任务，不把代理当步骤。保留原详情布局供展开。

### 002 — 实现和核对

常驻显示聚焦的进行中、复核中任务。Plan 的 [>]、[~] 为显示用运行标记，[ ] 为待办；Children 仅取显式引用和索引状态。按计划顺序补入尚未引用的子任务。点击进度或 /workspace-activity 打开详细活动，点击任务或子任务打开 Markdown。预览 Enter 切换。隔离索引模拟 Pi 1.10.0，32 和 120 列均展示两个运行步骤、两个活动子任务、两项待办；子任务与进度命中正确，完成和无焦点隐藏。三场景 179 列可切换详情，严格类型检查通过。

## Task Summary

**精简状态** [Pi 面板](../../../pi/extensions/csl-panel.ts) 共用状态视图，保留详情浏览。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 状态与详情各自复用 | 旧任务计划可能为纯文字 |
| 稳定性 | A | 类型与模拟派发 | 未实测物理终端 |
| 完整性 | A | 运行项、两项上限及切换已核对 | 无显式状态不推断 |

## Result

- T1: 日志 002：多运行项、待办限制、详情、三预览及严格类型检查通过。
- Review gate: Passed — 独立复核无阻断，核对计划筛选、子任务状态及详情入口。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 常驻和浮层输入与数据变化
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/compact-task-status/evidence/b391328f6b1ee0303898ccbf12adf98dc512bbeda948cb19a7f61ceaf29ba1d2.json#b391328f6b1ee0303898ccbf12adf98dc512bbeda948cb19a7f61ceaf29ba1d2
- Evidence: 日志 002
- Task fingerprint: b1cb828f4db47dbd92a3b8eb79676c3d4a8f2ef778edc0dd6b2420756be96ffe

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/compact-task-status/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/compact-task-status/evidence/b391328f6b1ee0303898ccbf12adf98dc512bbeda948cb19a7f61ceaf29ba1d2.json#b391328f6b1ee0303898ccbf12adf98dc512bbeda948cb19a7f61ceaf29ba1d2 | no blocking findings | d257b9597653b74e70f548f871d37eae56450fabbc081bda1f65b34ce7603bb3 |

## Verification

- Passed: 七文件快照匹配，严格类型及隔离索引模拟再次通过。未运行单测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "常驻与预览仅显示当前运行任务、进度、全部运行中步骤和子任务及接下来最多两项，完整信息可在浮层查看"
  }
]
```

## 计划

```
[
  {
    "id": "s1",
    "description": "核对任务计划与子任务来源"
  },
  {
    "id": "s2",
    "description": "实现精简常驻视图和详情入口"
  },
  {
    "id": "s3",
    "description": "核对多项并行、待办上限与点击"
  },
  {
    "id": "s4",
    "description": "完成复核"
  }
]
```
