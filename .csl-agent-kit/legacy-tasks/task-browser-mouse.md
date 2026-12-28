---
legacy: true
task_id: task-browser-mouse
reason: historical
source_sha256: ec136dd3447ed59cffc0d1987b340572d46b33ab9046ca8e326b5ec31ba9798d
---

# 任务浏览浮层鼠标交互

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 17:26)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/task-browser-mouse/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/task-browser-mouse/original.md)

```
# 任务浏览浮层鼠标交互

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 17:26) |
| Artifacts | [Artifacts](../artifacts/task-browser-mouse/) |
| Kind | Task |

## Target
- [x] T1: 在支持的 Pi 全屏模式中滚轮滚动列表与详情，单击选中、双击打开、点击标签切换、点击外部关闭，保留键盘操作

## Plan

使用 Pi 全屏鼠标事件和滚轮行数，在全屏时用居中留白接收框外点击，普通模式保留原布局。

## Execution Log

### 001 — 宿主接口

Pi 1.10.0 仅向框内派发鼠标事件。按下由组件接收后，宿主在同位置释放时产生带次数的点击。固定列表视口，避免选中后行移动。

### 002 — 输入核对

在 Pi 1.10.0 全屏渲染器中模拟 100×20 终端鼠标序列。点击 Workspace，滚轮按设置移动三行，单击选中第五项，双击同项进入 Markdown，滚动与返回后选项不变，框外点击调用关闭。32 列核对紧凑标签和两种模式的 Ctrl+N/P。

## Task Summary

**鼠标浏览** [浏览器](../../../pi/lib/task-browser.ts) 复用 Pi 事件，固定列表视口，使用全屏留白拦截框外点击。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 局部组件共享打开逻辑 | 需记录点击区域 |
| 稳定性 | A | 宿主渲染器模拟按下与释放 | 未实测鼠标硬件 |
| 完整性 | A | 覆盖列表、详情、标签和关闭 | 普通模式保留键盘 |

## Result

- T1: 全屏模拟滚轮、单击、双击、标签、关闭及键盘核对通过
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 单个只读浏览器局部输入映射
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/task-browser-mouse/evidence/970cb5d7cea4a3a0ad7cf33c4186b303d32c5a6c3203444a258fc99af4f77ea9.json#970cb5d7cea4a3a0ad7cf33c4186b303d32c5a6c3203444a258fc99af4f77ea9
- Evidence: 日志 002
- Result clarity: 列表位置与详情可视核对
- Bounded impact: 仅浮层存活期间
- Low risk: 无全局监听或写入，宿主负责事件解析
- Sufficient verification: 实际全屏渲染器模拟输入及窄屏键盘检查
- Task fingerprint: 4b1e44a43f8e1d1e49d6d3d8f72432dbed3247dbe140c83c301abd990887cc73

## Verification

- Passed: 快照后严格类型通过，未运行单测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在支持的 Pi 全屏模式中滚轮滚动列表与详情，单击选中、双击打开、点击标签切换、点击外部关闭，保留键盘操作"
  }
]
```
