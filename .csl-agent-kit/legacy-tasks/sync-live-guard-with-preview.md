---
legacy: true
task_id: sync-live-guard-with-preview
reason: historical
source_sha256: 0f6a2f43931d0e33ac065c46abe98b5b57c09f4295b8c83b7f7aba30a4261ea7
---

# 将当前 Guard 预览的界面与交互同步到真实浮窗

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 15:53)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/sync-live-guard-with-preview/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/sync-live-guard-with-preview/original.md)

```
# 将当前 Guard 预览的界面与交互同步到真实浮窗

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 15:53) |
| Artifacts | [Artifacts](../artifacts/sync-live-guard-with-preview/) |
| Kind | Task |

## Scope

同步当前 `/guard-preview` 已确认的浮窗布局、消息样式与页面交互。真实入口继续用 Guard 的公开会话数据和既有客户端权限。预览保留单独注册的入口、样例、模拟控制与 `/samples`。

## Target

- [x] T1: 真实 Pi Guard 浮窗采用当前预览的布局、会话标签页、消息标题配色和默认详情折叠；用户可用相同入口展开详情、切换页面。
- [x] T2: 真实浮窗的聊天、活动和配置展示对应的实际 Guard 数据。现有自然语言确认、命令、后台监督与派发照常运行。
- [x] T3: /guard-preview 保留样例数据与独立试验能力，仍可在该入口测试新功能。

## Decisions

两个入口共用已同步的布局、标签页、消息样式和详情折叠。预览扩展仍独立持有虚构记录、模拟快捷键和控制行为。真实状态与控制调用继续取自现有客户端，停止、重启与投递记录留在 More 菜单，Config 按钮切换到保存配置页。Activity 显示当前 Guard 快照的最近公开活动和本次打开浮窗后收到的事件。

## Task Summary

新增 `GuardOverlay`，两个入口通过它渲染标签页、详情切换和消息标题。真实浮窗从现有 IPC 接入配置和活动，区分实时工具步骤、历史步骤与完成回复。按钮仍调用既有命令入口并复用草稿与权限保护。

## Execution Log

- 目标与完成条件经用户确认。实现后在隔离 Pi 1.9.0 启动真实 Guard 进程，通过本地 Unix IPC 和仅本地的模型服务观察入口、历史、流式工具事件、窄终端与键鼠交互。
- 重跑自然语言操作观察。第一次运行中，无进展上限按既有逻辑将隔离 Guard 切到 `needs_attention`，使晚段的模型失败断言同时受后台状态影响。仅在复验夹具中设置 `noProgressLimit: null`，据此隔离验证意图模型不可用与斜杠命令回退。生产配置未改动。
- 两个扩展通过 TypeScript 检查，客户端通过 Node 语法检查，差异通过空白检查。没有运行项目测试套件，当前 Pi 会话尚未重载。

## Result

- T1: 通过实际 `/guard chat` 和 `/guard-preview` 验证共用布局、绿蓝 RGB 标题、默认折叠、键鼠切换和 25 组终端尺寸，并验证 Tab 在斜杠补全打开时优先补全。[界面观察](../artifacts/sync-live-guard-with-preview/evidence/observations.json)
- T2: 验证配置中空会话、实际角色和计划变更、真实活动、工具事件、最终回复与重开历史。验证提案和确认、一次性组合派发、目标确认拦截以及模型失败时的命令回退。[界面观察](../artifacts/sync-live-guard-with-preview/evidence/observations.json)、[控制路径观察](../artifacts/sync-live-guard-with-preview/evidence/intent-observations.json)
- T3: 确认 `/guard-preview` 可显示与展开样例、通过 `/samples` 复位，且预览操作未创建真实 Guard。[界面观察](../artifacts/sync-live-guard-with-preview/evidence/observations.json)
- Review gate: Required — R2 独立只读审查
## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 两个入口共用直接呈现实际页面的组件，复用现有编辑器、滚动及权限入口。 | 预览与真实数据在各自入口维护。 |
| Stability | A | 实际 SDK 验证现有输入、真实活动、组合派发和目标确认，类型和语法检查通过。 | 运行环境为隔离 Pi 1.9.0 和本地模型夹具，尚无独立审查。 |
| Completeness | S | T1、T2、T3 的用户可观察行为都有隔离记录。 | 当前 Pi 会话仍运行原有扩展版本。 |

## Block

- Reason: 当前 Pi 会话没有可调用的 Reviewer 调度工具来建立独立新上下文和实际只读权限。源码快照与自查证据已核验，尚无独立审查结果。
- Unblock when: 可调度独立新上下文的只读 Reviewer，核对固定源码和隔离证据。有发现时修复和复查，通过后完成最终验证。

## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 共享界面迁移涉及写权限控制、标签页与输入路由、实时事件和历史投影交互，需要独立核对权限与回归边界。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/sync-live-guard-with-preview/evidence/c83fa6d9704362005239b670e11bec5501eba7e75a6d98cb79707a69fc17b063.json#c83fa6d9704362005239b670e11bec5501eba7e75a6d98cb79707a69fc17b063
- Evidence: Result T1–T3，隔离 Pi 1.9.0 与 Unix IPC 记录、TypeScript 与语法检查
- Task fingerprint: aad436e06a499bfbef9946530b1c7bac00e38bee46d260643b9bb635869aae1f
```

## 范围

```
同步当前 `/guard-preview` 已确认的浮窗布局、消息样式与页面交互。真实入口继续用 Guard 的公开会话数据和既有客户端权限。预览保留单独注册的入口、样例、模拟控制与 `/samples`。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "真实 Pi Guard 浮窗采用当前预览的布局、会话标签页、消息标题配色和默认详情折叠；用户可用相同入口展开详情、切换页面。"
  },
  {
    "id": "t2",
    "description": "真实浮窗的聊天、活动和配置展示对应的实际 Guard 数据。现有自然语言确认、命令、后台监督与派发照常运行。"
  },
  {
    "id": "t3",
    "description": "/guard-preview 保留样例数据与独立试验能力，仍可在该入口测试新功能。"
  }
]
```
