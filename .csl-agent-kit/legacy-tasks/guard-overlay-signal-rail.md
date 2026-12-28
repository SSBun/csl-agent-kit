---
legacy: true
task_id: guard-overlay-signal-rail
reason: historical
source_sha256: 3cfd7f3231d4ff86115c2aa317e6f7d2cc22792c7291b5b8e605149910f66337
---

# 真实 Guard 浮层采用 Signal rail 设计

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 14:29)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-overlay-signal-rail/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-overlay-signal-rail/original.md)

```
# 真实 Guard 浮层采用 Signal rail 设计

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 14:29) |
| Artifacts | [Artifacts](../artifacts/guard-overlay-signal-rail/) |
| Kind | Task |

## Scope

将已确认的 Signal rail 视觉应用到真实 `/guard` 浮层。数据使用当前客户端与快照；保留原有权限、代次、投递处置、模型选择和重启回执逻辑。用户内容及上游业务错误保持原文，不生成模拟配置。工作区已有 Guard 恢复相关改动及 Required 审查义务，本任务不替代或清除该义务。

## Target
- [x] T1: 真实 Guard 浮层采用已确认的 Signal rail 设计，固定显示真实状态与模型、thinking、计划、角色及完成条件，使用英文界面并保留现有聊天、补全、模型选择、控制、滚动和关闭行为。

## Plan

1. 复用查看客户端的实际快照和事件更新固定顶部配置。
2. 应用中性背景、状态色边栏、单行状态底色及原有命令路径的操作栏。
3. 在隔离 SDK、Guard 进程和本机模拟模型中核对数据、输入、布局和控制。
4. 固定当前源码与证据，等待具备 fresh/read-only 能力的独立审查；有发现则修复和复查，再执行最终验证。

## Decisions

用户已明确要求把选定原型应用到真实 Guard。固定顶部直接消费快照和配置、状态、计划、模型响应，通过新增只读 onMetadata 回调更新。客户端 compact 模式抑制重复长帮助，使用英文界面标签及工具/MCP/报告类型标题；默认 CLI 保留原路径。操作按钮复用 viewer.submit，不新增后端控制授权。草稿非空或请求未完成时禁用按钮，避免丢失输入。真实状态不连接示例消息模块。

## Execution Log

### 001 — 数据入口与实现

读取当前 GuardChat、客户端和 daemon.snapshot，确认真实模型、thinking、计划、角色、完成条件及下次唤醒可从快照取得。增加元数据观察回调；计划和模型响应、配置与状态事件更新面板；现有ping刷新也更新元数据并检查连接代次与序号。GuardChat顶部改成状态色边栏、单行状态底色、固定配置、英文命令说明及操作栏。输入渲染改为复制Editor缓存数组后添加提示，保留光标、补全和滚动坐标。按钮受已有writable/controller状态约束，点击仍走已有客户端命令。真实工具和MCP事件仅展示服务实际提供的名称和状态，不编造参数或结果。

### 002 — 隔离实例验证

当前 Pi 1.9.0 的实际 InteractiveMode、真实 Guard 进程和Unix IPC连接本机模拟模型，观察真实模型、thinking、角色、完成条件与周期；修改计划、角色和完成条件后顶部立即刷新。聊天产生一次本机模型调用并显示回复；/status、命令补全、分页顶部固定、只读呈现约束、草稿保护、Stop按钮、停止后的control-only入口、普通模式、关闭后主草稿及模型上下文保留均通过。核对20–118列和12–46行的布局边界。初次隔离目录过长触发既有socket长度保护，改用短临时目录后通过。首次普通模式观察误匹配了背景旧内容，改为等待当前组件的实际controller及phase后通过。

JavaScript语法、匹配当前宿主和Node声明的严格TypeScript检查及diff格式均通过。未运行单元测试或项目测试套件，没有操作生产Guard。证据见[observations.json](../artifacts/guard-overlay-signal-rail/evidence/observations.json)。已查看真实顶部ANSI输出。没有在用户当前会话reload，浅色主题、完整模型选择弹窗及真实MCP服务未做运行核对；模型选择调用路径保留，类型检查覆盖。

### 003 — 审查能力缺口

当前会话没有可调用的fresh/read-only独立子Agent调度工具，MCP工具搜索也未找到subagent能力。真实UI新增控制入口和跨客户端元数据更新，需要R2独立审查；不能用当前作者自查代替。实现和隔离证据已准备，等待可验证的独立审查能力。原恢复任务的Required义务仍保留。

## Task Summary

**真实Guard浮层**：[pi/lib](../../../pi/lib/) 将GuardChat改为Signal rail固定顶部，显示实际配置并保留编辑器、补全、分页、模型选择与关闭行为；增加受现有状态约束的操作栏。

**Guard查看客户端**：[bin/guards](../../../bin/guards/) 增加只读元数据观察和浮层compact呈现，已有IPC响应同步顶部，保留默认CLI及业务控制检查。

**隔离观察**：[evidence](../artifacts/guard-overlay-signal-rail/evidence/) 保存真实进程与IPC观察脚本、结构化结果、ANSI输出和当前宿主类型检查配置。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| Simplicity | A | 复用现有连接、快照、响应和命令，不新增业务协议或依赖。 | 多处已有响应需维护同一个元数据回调。 |
| Stability | A | 真实进程、IPC和当前SDK验证数据更新、聊天、布局、停止、草稿保护及上下文边界，语法和类型检查通过。 | 独立审查待执行；完整模型弹窗、浅色主题及真实MCP未做运行核对。 |
| Completeness | A | 顶部设计、真实字段、英文界面标签和核心交互已有实际观察。 | 最终交付需独立审查；上游业务错误和用户内容保留原文。 |

## Block

- Reason: 当前会话无fresh/read-only独立Reviewer调度能力；跨真实客户端及控制入口的R2审查尚未执行，不能记录Passed或最终完成。
- Unblock when: 可在新上下文中调度具备实际只读权限、当前源码和证据访问的独立Reviewer；对固定快照完成task-review，有发现则修复并复查，通过后执行最终验证。

## Result

- T1: Pi 1.9.0实际InteractiveMode、隔离Guard进程和Unix IPC验证真实模型/thinking/计划/角色/完成条件；配置事件及计划响应刷新顶部，聊天与停止、补全、草稿和上下文保护通过。见evidence/observations.json。模型弹窗保留原调用并通过类型检查，尚未实际打开；真实MCP和浅色主题未运行核对。
- Review gate: Required — 真实UI与客户端变更需要独立审查；当前会话缺少fresh/read-only调度能力，保留Required。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 真实Guard新增可点击控制入口、异步元数据更新及compact消息呈现，涉及当前已有待审查恢复链路；需要fresh/read-only独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-overlay-signal-rail/evidence/4562527b679d0f893f2631cf4d4e000e44631b5fd37f8fae0a988a9afc0bcb0a.json#4562527b679d0f893f2631cf4d4e000e44631b5fd37f8fae0a988a9afc0bcb0a
- Evidence: Execution Log 002；observations.json；当前宿主strict TypeScript、JavaScript语法及diff检查通过。
- Task fingerprint: 7403f214d8b9f92d66542f68fc0deb7e50fe6c5f73021ff2b84a74983d2d5efe
```

## 范围

```
将已确认的 Signal rail 视觉应用到真实 `/guard` 浮层。数据使用当前客户端与快照；保留原有权限、代次、投递处置、模型选择和重启回执逻辑。用户内容及上游业务错误保持原文，不生成模拟配置。工作区已有 Guard 恢复相关改动及 Required 审查义务，本任务不替代或清除该义务。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "真实 Guard 浮层采用已确认的 Signal rail 设计，固定显示真实状态与模型、thinking、计划、角色及完成条件，使用英文界面并保留现有聊天、补全、模型选择、控制、滚动和关闭行为。"
  }
]
```
