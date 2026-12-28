---
legacy: true
task_id: guard-model-thinking-selector
reason: historical
source_sha256: ae08ac4c13e22f261e5035ded6eda49c64a13d28ae28a1314cc11e985d5bdde9
---

# 为 Guard 会话添加模型与思考等级配置

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-09 20:34)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-model-thinking-selector/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-model-thinking-selector/original.md)

```
# 为 Guard 会话添加模型与思考等级配置

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-09 20:34) |
| Artifacts | [Artifacts](../artifacts/guard-model-thinking-selector/) |
| Kind | Task |

## Target

- [ ] T1: 新建 Guard 直接使用默认模型和 thinking 等级，不弹出选择；/guard model 先选择模型再选择对应 thinking 等级，保存全局默认值供新建 Guard 使用。
- [ ] T2: Guard 浮窗支持 /model，先选择模型再选择对应 thinking 等级，仅更新当前 Guard 后续运行。

## Plan

1. 已实现 Guard 默认值读写、创建时优先级和两个交互入口。
2. 已完成定向类型检查、语法检查与不发起模型生成的真实 SDK 冒烟检查。
3. 待真实 Pi 终端验证模型选择、thinking 选择、取消、焦点恢复及新建默认值消费。
4. 待宿主提供 fresh、read-only 子代理工具后完成 R2 独立 task-review；不可用时保留 Required 并阻塞完成。

## Decisions

用户已确认修订后的完整目标：创建不弹选择，浮窗修改当前 Guard，主会话命令修改全局默认值。

未配置 Guard 专用默认值时，沿用原有的创建时继承主会话行为。显式创建字段优先于 Guard 全局默认值，再回退到主会话。选择列表使用独立 SDK 的可用物理模型及 SDK thinking 能力定义。模型切换只允许当前 writer，并在当前轮次和排队输入结束后执行，不改变监督启停或计时计划。

## Execution Log

### 001 — 目标对齐

用户修订创建流程后确认完整目标。工作区已有多项 Guard 修改，本任务在现有内容上做定向增量修改。任务列表命令因其他记录缺少标准状态行失败；本任务创建、恢复和焦点绑定成功，不修改无关记录。

### 002 — 实现与已执行验证

新增全局默认值存储和共享顺序选择器。主命令保存新建默认值；浮窗隐藏自身后显示两步选择，保留查看端连接，再通过 IPC 更新当前 Guard。daemon 使用 SDK 切换模型和 thinking，并持久化配置；失败尝试恢复原运行时，恢复失败则停止 Guard。新增快照与状态查询中的 thinking 字段，并更新使用说明。

JavaScript 语法检查和 git diff --check 通过。使用当前宿主 Pi SDK 1.8.0 类型声明进行 strict/noEmit 定向检查，结果 0 diagnostics。npm check 包含测试套件，未执行；未运行单元测试或项目测试套件。

真实 SDK 冒烟检查在临时 CSL 数据根及独立 SDK 会话中进行，没有启动 daemon 进程或模型生成。观察到模型切换和落盘一致、low→medium thinking 修改一致、重新加载配置成功、只读调用拒绝、不支持等级拒绝并恢复原配置、全局默认值读写一致。证据见 [SDK 观察记录](../artifacts/guard-model-thinking-selector/evidence/sdk-smoke.json)。临时数据已清理，真实全局默认值未更改。

### 003 — 未完成验证与审查能力

当前工具集没有可创建 fresh、read-only Reviewer 的宿主子代理工具；未通过嵌套 Pi CLI、daemon 或自审代替。真实终端中模型选择与取消后的焦点恢复尚未观察，新建默认值消费目前只有静态入口证据。保留目标未勾选，完成门禁受阻。

## Task Summary

**Pi Guard 界面**，位于 [pi](../../../pi/)：新增 /guard model 默认值入口及浮窗 /model，按模型、对应 thinking 等级顺序选择，支持取消和返回原浮窗，并更新使用说明。

**Guard 运行时**，位于 [bin/guards](../../../bin/guards/)：新增全局默认值读写与创建优先级，提供 writer 专属模型切换 IPC、能力校验、配置持久化及失败恢复，并在查询中暴露 thinking。

## Result

T1：静态追踪主命令至选择器、默认值保存及 TargetBridge.create 的读取优先级。SDK 观察确认隔离默认值读写一致。尚未从真实 Pi 交互创建新 Guard 验证全链路，因此保留目标未完成。
T2：静态追踪浮窗 /model 截获、两步选择、Viewer.setModel、model IPC、daemon.changeModel 和 SDK 消费路径。SDK 观察确认运行时切换、持久化和重载；真实浮窗的键盘选择、取消及焦点恢复尚未观察，因此保留目标未完成。
- Review gate: Required — R2 需要 fresh、read-only 独立 task-review；当前宿主工具不可用，不以自审替代。
## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用 Pi select、模型能力 API、SDK setModel/setThinkingLevel 和现有 IPC；两个入口共享选择器，无新增依赖。 | 跨异步切换需要显式恢复与生命周期保护，增加有限分支。 |
| Stability | B | strict 类型检查、JS 语法与真实 SDK 模型切换、拒绝路径、持久化观察通过。 | 真实终端焦点和取消交互未验证，R2 独立审查能力缺失，不能确认完整稳定性。 |
| Completeness | B | 已实现两个入口、默认值消费、会话级保存和中文说明。 | 真实 Pi 新建及浮窗交互证据不足，必需独立审查未执行，不能声明交付完成。 |

## Block

Reason: 当前宿主未提供 fresh、read-only Reviewer 子代理工具，无法完成 R2 强制审查；真实 Pi 终端的两步选择、取消焦点恢复及新建默认值消费尚未验证。

Unblock when: 提供支持只读隔离和报告持久化的 fresh 子代理工具，并取得真实 Pi 交互验证证据；重新检查当前源码后完成独立 task-review 和最终验证。

## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨 Guard 界面、配置持久化和异步 SDK 模型切换，涉及 writer 权限、失败恢复与生命周期；真实 TUI 验证尚缺，不能豁免独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-model-thinking-selector/evidence/1ec1fa66bd2cb92545dd6e41b73049d9484ec9693c8ea6422e13fd9d2a0760ca.json#1ec1fa66bd2cb92545dd6e41b73049d9484ec9693c8ea6422e13fd9d2a0760ca
- Evidence: 任务 Result 与 Self Assessment；SDK 冒烟观察 evidence/sdk-smoke.json；0 diagnostics 定向类型检查和 JS 语法检查通过，真实 TUI 未验证。
- Task fingerprint: a1f2d361009cc27fde6ae3bfe239449106cc7d8cb7271b904637dfca66b0fa49
```

## 目标

```
[
  {
    "id": "t1",
    "description": "新建 Guard 直接使用默认模型和 thinking 等级，不弹出选择；/guard model 先选择模型再选择对应 thinking 等级，保存全局默认值供新建 Guard 使用。"
  },
  {
    "id": "t2",
    "description": "Guard 浮窗支持 /model，先选择模型再选择对应 thinking 等级，仅更新当前 Guard 后续运行。"
  }
]
```
