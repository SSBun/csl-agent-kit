---
legacy: true
task_id: trim-guard-panel-report
reason: historical
source_sha256: e6dedaf4dbee0ee15f700f4f6230b274455491449615aa1a2f0d787e53df6509
---

# 移除底部 Guard 行里的长报告

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 10:55)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/trim-guard-panel-report/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/trim-guard-panel-report/original.md)

```
# 移除底部 Guard 行里的长报告

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 10:55) |
| Kind | Task |

## Target
- [x] T1: 底部 Guard 行不显示上一轮报告全文，保留状态、下次检查时间及可用的简短阻塞提示。Guard 聊天仍可查看原报告。

## Execution Log

### 001 — 移除长报告的渲染入口

底部面板直接消费 `lastAction`，导致监督报告连同工具证据在一行显示。删除该回退，状态和下次检查时间沿用原布局，当前错误或等待提示限制在 56 个终端列内。报告存储、聊天呈现和结构化查询沿用现有路径。

隔离 Pi 1.9.0 的真实底部面板验证了定时状态和时间、真正的用户等待提示及等待解除后的提示清空。长报告夹具未出现在底部，`guard_manage inspect` 仍可读取原报告。TypeScript 和差异格式检查通过。未运行项目测试套件，未重载当前 Pi 主会话。

## Task Summary

**Pi Guard 面板**（[Pi 扩展](../../../pi/extensions/csl-guard.ts)）删除最近监督报告尾部文本，只展示状态、下次检查时间及简短的当前原因。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 删除长报告回退，沿用原有单行渲染。 | 调整限于该面板。 |
| 稳定性 | S | 实际 Pi TUI 观察状态、时间、真实等待与解除，严格类型检查通过。 | 使用隔离主会话与模型替身。 |
| 完整性 | S | 底部不显示长报告，查询可返回原报告，聊天渲染路径沿用原实现。 | 当前运行会话尚未重新加载。 |

## Result

- T1: 隔离 Pi 1.9.0 实际面板显示监控状态、计划时间和真实待确认提示，确认解除后提示消失。长报告夹具未显示，guard_manage inspect 返回原报告，聊天路径源码保持原实现。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 单个面板行取消长报告字段回退并限制当前提示宽度。
- Snapshot: sha256:8873af5a783106a210465d0e821c5ea63f0a673146b5b76cf1754d64095a8575
- Evidence: 实际 Pi 1.9.0 隔离底部面板观察、严格 TypeScript 和差异格式检查。
- Result clarity: 截图中标出的历史报告和保留字段有明确读取入口。
- Bounded impact: 只改变 GuardSection 的展示内容及其使用的类型。
- Low risk: 可逆的显示变更，投递、定时、报告存储及查看功能均沿用现有路径。
- Sufficient verification: 真实 Pi 底部面板读取状态和下次时间，实际等待和解除带来可见变化，长报告字段在查询中可读而未出现在面板。
- Task fingerprint: 550f0bfed9f054178d3b390df2abff94c1be44253f579d97b5aaab2afcdd5153

## Verification

- Passed: Pi 1.9.0 隔离交互、严格 TypeScript、差异格式通过。未运行项目测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "底部 Guard 行不显示上一轮报告全文，保留状态、下次检查时间及可用的简短阻塞提示。Guard 聊天仍可查看原报告。"
  }
]
```
