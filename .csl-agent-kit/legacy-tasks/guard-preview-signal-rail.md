---
legacy: true
task_id: guard-preview-signal-rail
reason: historical
source_sha256: 31389f98d9df93e66dd43b725d2545c9b15ff85665918d4acbcf072a2de89361
---

# Guard 预览采用状态色边栏设计

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-10 14:12)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-preview-signal-rail/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-preview-signal-rail/original.md)

```
# Guard 预览采用状态色边栏设计

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-10 14:12) |
| Artifacts | [Artifacts](../artifacts/guard-preview-signal-rail/) |
| Kind | Task |

## Scope

仅调整 `/guard-preview` 顶部为用户选定的 Signal rail；不修改真实 Guard、消息数据或业务连接。

## Target
- [x] T1: 将 /guard-preview 改为已选方案02 Signal rail，以中性顶部、随状态变色的左边栏和轻量状态条替代整块紫色背景，保留固定配置、23条模拟消息、滚动输入和原有预览操作。

## Plan

1. 将顶部呈现改为状态色边栏及单行浅色状态条。
2. 核对状态颜色、背景范围和原有消息与交互。
3. 保存观察证据并交付。

## Decisions

用户明确选择已展示的方案02。顶部沿用终端中性背景，仅状态行着浅色背景；左侧用单列粗线代替网页像素边栏。等待为琥珀色、运行绿色、暂停灰色、停止红色；标题、配置标签和活动页签使用绿色系。为深浅主题分别提供状态前景与背景色。

## Execution Log

### 001 — Signal rail 实现与宿主观察完成

移除顶部 customMessageBg，保持原有宽度、高度、输入坐标及控制命中区。添加贯穿顶部标题、状态、配置和操作的状态色边栏，只有状态条着背景色。调整标题、配置标签和活动页签配色。

在 Pi 1.9.0 实际 InteractiveMode 的隔离合成终端中，确认顶部所有行具有边栏、只有一行背景填充、恢复状态改变边栏颜色、暂停与停止颜色不同。再次逐页观察23条消息；/samples、恢复、周期与thinking修改、消息输入、分页顶部固定、标签、全屏SGR点击、停止、普通模式键盘和关闭后草稿及上下文保留均通过。尺寸边界安全降级通过。当前宿主严格类型检查及 git diff --check 通过。未运行单元测试或项目测试套件，未执行真实Guard或服务调用。已查看保存的桌面ANSI输出；用户可见终端尚待reload后评审，浅色主题配色未做运行观察。

## Task Summary

**Guard 终端预览**：[pi/extensions](../../../pi/extensions/) 将顶部改为方案02的中性背景、状态色边栏、单行浅色状态条及绿色系标签，保留消息与交互。

**观察证据**：[evidence](../artifacts/guard-preview-signal-rail/evidence/) 保存当前宿主呈现观察脚本、结果、逐页消息及宽窄窗口ANSI输出。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| Simplicity | S | 修改单个呈现函数，无新依赖或业务变更；复用现有尺寸和输入布局。 | 状态色需要在同一颜色表中维护。 |
| Stability | A | 背景范围、状态色变化及既有交互由当前宿主观察核对，严格类型检查通过。 | 合成终端观察，浅色主题和用户当前可见终端未做运行观察。 |
| Completeness | S | 已选择方案02的三个关键特征均落地，23条模拟消息和原有功能保留。 | 网页像素边栏适配为单列终端粗线。 |

## Result

- T1: /guard-preview 已采用方案02；顶部全行状态色边栏且仅状态行有浅色背景；颜色随运行状态变化，23条模拟消息及既有滚动输入和预览操作通过宿主观察。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 单个预览呈现函数的样式变更，布局和业务控制路径保持原样。
- Snapshot: pi/extensions/csl-guard-preview.ts sha256:d6efb31c8664a6df372db1e19c1cbb3e8c36a2d8592f3430b9cb64567b7e7b6b; observations.json sha256:35dc1a95d503e9e3e933c36894314ab8204efe4dcc8d7c3d302ef23fd8209dec
- Evidence: Execution Log 001；evidence/observations.json；当前宿主严格tsc和git diff --check通过。
- Result clarity: 用户明确选择同一HTML已展示的方案02 Signal rail用于原生预览。
- Bounded impact: 仅预览顶部样式，无真实Guard或网络依赖变更，宽度及输入命中区保留。
- Low risk: 本地可撤销显示改动，示例状态不控制业务，尺寸边界已有观察。
- Sufficient verification: 实际InteractiveMode观察边栏、单行背景、状态色变化，并核对23条消息和原有交互；类型检查通过。
- Task fingerprint: e540c4761c8be2c0910e98f7c737374d84e6741905cf5166dfea867b99d62555

## Verification

- Passed: 当前源文件哈希与观察版本一致，已查看桌面ANSI呈现；未运行单元或项目测试，浅色主题及用户可见终端尚未运行观察。
```

## 范围

```
仅调整 `/guard-preview` 顶部为用户选定的 Signal rail；不修改真实 Guard、消息数据或业务连接。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "将 /guard-preview 改为已选方案02 Signal rail，以中性顶部、随状态变色的左边栏和轻量状态条替代整块紫色背景，保留固定配置、23条模拟消息、滚动输入和原有预览操作。"
  }
]
```
