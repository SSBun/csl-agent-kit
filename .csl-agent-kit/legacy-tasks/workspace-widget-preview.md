---
legacy: true
task_id: workspace-widget-preview
proposal_id: task-system-v2
reason: historical
source_sha256: cfeb087c987b6569bf48074b6bcea83617cf1f503ea2ee5c3a05b8ed24502c4d
---

# Pi 统一工作区面板交互预览

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 15:48)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/workspace-widget-preview/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/workspace-widget-preview/original.md)

```
# Pi 统一工作区面板交互预览

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 15:48) |
| Artifacts | [Artifacts](../artifacts/workspace-widget-preview/) |
| Kind | Task |

## Target
- [x] T1: 提供类似 guard-preview 的独立调试入口，可切换模拟场景查看统一面板的实际终端布局，不替换正式面板或操作真实任务。

## Plan

使用独立 /workspace-preview 命令，提供模拟终端、切换场景、宽度、播放和用量显示。只在浮层内部绘制组件及编辑器位置，隔离真实状态。通过类型检查及终端预览核对。

## Execution Log

### 001 — 入口与边界

核对 Guard 预览的 Pi 注册、场景和清理机制。沿用 custom overlay，保持正式 Widget 不变，模拟数据与渲染分离。

### 002 — 渲染核对

通过真实 Pi TUI 和模拟终端查看聚合、切换宽度、自动播放与退出焦点。去掉全部代理集中一行时重复出现的用量，复查独立、混合、中文窄屏与 Guard 样例。严格类型检查通过。

## Task Summary

**Pi 预览** [Pi](../../../pi/) 新增独立命令、十二个模拟场景及纯展示组件，不接入实际业务数据。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 仅命令及渲染模块，无新依赖 | 只覆盖展示 |
| 稳定性 | A | 类型检查、播放切换及焦点恢复通过 | 模拟终端未覆盖各宿主键盘协议 |
| 完整性 | A | 场景、宽度、用量及关联去重可用 | 未在用户实际会话加载 |

## Topic

- Schema: task-topic/v1
- Reference: self:task-system-v2
- Repository: local
- Revision: 49f348d52752c560fe0aeffc5ca63a4497a0b7457ba4e9a51e984b049a3c9e57
- Applies: TS-02
- Mode: implementation

## Result

- T1: 12 个场景可选，模拟终端预览验证按键、用量切换、聚合、窄屏和退出，未操作真实任务。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 独立模拟数据展示
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/workspace-widget-preview/evidence/36299033ece2ccd2382458b9361ec4c2e1568ad97faafd9048fd2dc173e5cb76.json#36299033ece2ccd2382458b9361ec4c2e1568ad97faafd9048fd2dc173e5cb76
- Evidence: 日志 002
- Result clarity: 独立预览，正式组件不变
- Bounded impact: 仅手动调用预览命令
- Low risk: 无持久化，退出清除定时器
- Sufficient verification: 模拟终端及严格类型检查
- Task fingerprint: 1db8534a26e7e5fd131962d39cf2f8c06cea6670df8c325fb46e34a91cd077c4

## Verification

- Passed: 当前两文件内容已固定且严格类型检查通过，未运行单元测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "提供类似 guard-preview 的独立调试入口，可切换模拟场景查看统一面板的实际终端布局，不替换正式面板或操作真实任务。"
  }
]
```
