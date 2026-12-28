---
legacy: true
task_id: redesign-guard-supervision-overlay
reason: historical
source_sha256: 0ae548273308d9ebc02c91ba60858acfa03e90aed4edd8b1e3d31b6a1471fa50
---

# 改进 Guard 监督面板并用 guard-preview 验证设计

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 17:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/redesign-guard-supervision-overlay/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/redesign-guard-supervision-overlay/original.md)

```
# 改进 Guard 监督面板并用 guard-preview 验证设计

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 17:25) |
| Kind | Task |

## Plan

为预览提供专用进度视图和场景，实际渲染不同尺寸并检查正式入口保持原布局。

## Execution Log

### 001 — 确定隔离方式

预览和正式入口共用 GuardOverlay。仅在预览传入可选数据时启用四个标签和进度摘要，保留正式入口默认行为。

### 002 — 预览验证

通过 Pi 1.10.0 原生主题和 GuardPreview 离屏渲染，修正窄屏输入区及状态图标。9 场景、4 页、5 尺寸、2 主题共 360 个组合，宽高与光标检查无异常。模拟点击设置、查看证据、重试和演示授权，页面及状态符合预期。

## Task Summary

**Pi 预览** [扩展](../../../pi/extensions/) 提供九个演示场景、退避倒计时和验收证据，区分自报进度与已验证条件。

**终端浮窗** [渲染器](../../../pi/lib/) 按可选预览数据启用四标签、进度摘要与紧凑布局。正式入口未传入预览数据。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用原有渲染和滚动组件 | 共享渲染器需保留预览分支 |
| 稳定性 | A | 360 组渲染和四个操作已核对 | 未实机验证终端鼠标协议 |
| 完整性 | A | 场景覆盖配置、进度、等待、阻塞和完成 | 数据为演示样例，未接入实际监督 |

## Target
- [x] T1: 在 guard-preview 验证面板的目标、进度、证据、下一步和人工介入提示，保留聊天和现有操作。

## Result

- T1: 通过 GuardPreview 渲染 360 组合并核对 4 个模拟操作，已呈现目标、验收与证据、自报进度、等待原因和下一步。正式入口保持默认三页。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅演示场景与可选展示，无真实派发
- Snapshot: sha256 csl-guard-preview.ts 9aa99d2dd48a7df3d3236e1a2335e2e581bf42cc383dfb3afb8ceb90f431a87f guard-overlay.ts c4736c7b62d6809aea609c863db585801edb29d6afed8df1e0a332d19b65c268
- Evidence: 日志 002
- Result clarity: 只做预览和验证
- Bounded impact: 可选预览数据仅由演示命令传入
- Low risk: 演示操作仅切换内存场景，无外部效果
- Sufficient verification: 实际渲染并核对页面，差异格式检查通过
- Task fingerprint: 57b8bdb12e7e005ca9b9be36fe72f165cd394fabfc79993c7148d11294432079

## Verification

- Passed: 两文件摘要一致，未运行项目测试和真实监督。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在 guard-preview 验证面板的目标、进度、证据、下一步和人工介入提示，保留聊天和现有操作。"
  }
]
```
