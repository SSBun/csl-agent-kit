---
legacy: true
task_id: design-settings-tabs
reason: historical
source_sha256: f759aa255896341ee17c9598e319806c99cdae3be2c07c5e6627aa5c2a92b1e9
---

# Guard 与 Subagent 设置页设计

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 01:37)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/design-settings-tabs/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/design-settings-tabs/original.md)

```
# Guard 与 Subagent 设置页设计

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 01:37) |
| Artifacts | [Artifacts](../artifacts/design-settings-tabs/) |
| Kind | Plan |

## Scope

设计 Pi 设置浮层，保留任务模式与已有评审设置。只设计新建默认值、资源限制及只读信息。当前 Guard 的目标、判据、授权与调度操作留在实例页。按用户新指令实施并测试，使用隔离配置。

## Target
- [x] T2: Guard 模型和思考等级成对提交，取消不写入。默认监督方式、计划和派发只能影响新建实例，显式参数优先。
- [x] T3: 子代理按角色显示模型来源、回合、超时、Token 预算和本机保留期。新启动使用明确指定的参数或已保存默认值，续接沿用原契约，策略修改不触发清理。
- [x] T1: /csl-settings 采用 Guard 风格的分栏或标签导航，展示 Guard 与 Subagent 配置、来源及生效范围，保留原有选项。

## Decisions

- 单个居中浮层沿用 Guard 的 92% 宽、90% 最大高度、边距 1。Task、Guard、Subagent、Review 四页。顶部显示范围，行显示当前值与来源，底部显示选中项说明、错误及快捷键。窄屏值换行，滚动跟随焦点。Tab/Shift+Tab 切页，方向键移动，Enter 编辑或提交，Esc 逐级返回。切页保留各页光标，编辑中不跨页。单项即时保存，有依赖的设置成组提交。重置只清除选中覆盖值。
- Guard 全局模型复用独立 SDK 认证列表及能力校验。清除模型组合后随主会话。新增用户级创建策略，独立于现有模型文件。默认 single；scheduled 可选间隔（初值 300 秒）或 Cron 加时区，复用调度校验。single 不承诺定时唤醒。派发提供沿用系统、仅观察和自定义事件，空集保留，事件不得超出观察范围；显式 hooks 或 dispatchHooks 保持现有优先语义。配置不启动监督。
- Subagent 按 Analysis、Explorer、Reviewer 展示。前两者继承主会话模型，Reviewer 链接 Review 唯一编辑入口。新建默认回合分别 10、10、30，范围 1–30、1–300、1–300。超时 300、300、600 秒，界面输入 1–600 秒，工具仍支持 1–600000 毫秒。Token 预算默认不设额外上限，可选正安全整数，回合边界检查。并发 4、记录容量 32 只读。本机保留期 30 天，可选 1–36500，复用 retention。文件授权逐次指定。

## Task Summary

**设置浮层** [Pi](../../../pi/) 增加四页配置界面、用户级覆盖值解析和新建子代理预算读取。

**Guard** [创建与部署](../../../bin/guards/) 接入创建策略、模型重置和新草稿默认计划。

**测试** [Pi 相关测试](../../../tests/) 覆盖设置输入、保存、模型取消、实例创建和角色预算。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 单浮层复用模型目录、调度和保留期校验 | 兼容旧选择器的路径仍独立 |
| 稳定性 | A | 严格类型检查和 35 项相关测试通过，覆盖取消、显式覆盖与续接 | 模拟终端未覆盖所有键盘协议 |
| 完整性 | A | 四页、配置持久化、创建参数和焦点恢复均已核对 | 模型目录模拟，未启动真实 Guard 或付费模型 |

## Plan

1. 将现有命令选择循环整合为单浮层，复用 Guard 布局规则和现有 Task、Review 校验与存储。区分已保存值、继承值与实际生效值，错误就地展示，关闭恢复会话焦点。
2. 接入 Guard 模型设置及保留期，先提供已有能力。新增 Guard 策略和角色预算使用用户设置独立命名空间，读写保留未知键。各运行入口与 UI 共用解析器，显式值优先，其次用户默认，再回退现有行为。无效配置指出字段并允许修复。
3. 在 Guard 创建时解析策略。子代理在新提交时解析角色默认，替换 Reviewer 提前填充的默认参数；续接和在途任务不重读新预算。保持 Reviewer 启动校验与只读权限。
4. 验收覆盖窄屏、空模型列表、取消、重开、无效输入、旧配置兼容、显式参数覆盖、已有实例不变、仅观察不派发、续接预算不变和保留期不自动删除。未授权时不运行测试套件。

## Execution Log

### 001 — 现有入口与扩展范围

核对 guard-overlay、Guard bridge、模型设置、subagent-runtime、Reviewer 命令和 retention 实现。现有持久化入口可支持 Guard 模型组合、评审设置和保留期。监督策略与角色预算目前由创建参数及代码默认值决定，需要增加读取路径。只完成设计。

### 002 — 开始实施

确认 Guard 创建读取 bridge，Reviewer 命令提前设置预算，续接从会话读取已有选项。基线设置测试有 7 项因主题模拟缺失失败，需同步测试夹具。

### 003 — 接入与验证

单浮层四页已接入。Core 在 timer 允许时也为 single 建立计时器，因此对这种组合展示可编辑间隔。检查了部署草稿、创建、角色预算、续接、模型选择和保留期。修正已有测试中的主题、工具顺序及关闭提示假设。四个相关测试文件共 34 项通过。用 Pi TUI 及模拟终端验证 90×26、40×17 合成与焦点恢复。未登录外部模型，Guard 创建测试在子进程启动前拦截。

### 004 — 快照更新

首轮期间运行时文件发生并行更改，旧快照失效。该文件从任务开始即为 Git 未跟踪文件，无 HEAD 差异可用。当前 SHA256 为 c6655db8065631a6ca0183767bf5ea0c67ff7d7867d89edd832ecfcafcea2f53。核对本任务改动仅为导入 limits、去除固定解构默认值和按角色解析预算。第 453 行续接、547–548 行解析和 585 行保存均保留。严格类型检查和四文件 35 项重跑通过。

## Result

- T1: 当前工作区四页命令按键测试、窄屏渲染和重开通过。Pi TUI 模拟终端合成及焦点恢复通过，未操作用户会话。
- T2: 模型目录模拟验证取消、成对提交、重置，Bridge 在启动前捕获两份创建配置，计划、空派发和显式参数符合预期。
- T3: 更新快照后严格类型检查、四文件 35 项全部通过，确认续接传递原 options，新提交解析角色预算，Reviewer 入口未填充旧默认。未调用付费模型。
- Review gate: Passed — 复审完整读取 11 文件，TR-1 运行时身份与续接预算已核实，无阻断发现。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨浮层、监督派发及角色运行预算
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/design-settings-tabs/evidence/16d8df69dc7f4b27c58490a446ea7a160c1820a6f81a2aa505c0d8709ff74c86.json#16d8df69dc7f4b27c58490a446ea7a160c1820a6f81a2aa505c0d8709ff74c86
- Evidence: 执行记录 003–004 及 T1–T3
- Task fingerprint: 14fa74529bc85dff53b07370cdb69c390c26d7435df8a1a7d43753bb3b16cdf8
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/design-settings-tabs/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/design-settings-tabs/evidence/81d04a3e1fad11aac55721a099830b285500e92f5eefb8631b196aabc3d22023.json#81d04a3e1fad11aac55721a099830b285500e92f5eefb8631b196aabc3d22023 | invalidated by drift | ef2bfe8d7220cf519bb37d3d2d8209750e926bfd6fbcc3d9bcb3886cf8a694ca |
| 02 | [Round 02](../artifacts/design-settings-tabs/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/design-settings-tabs/evidence/16d8df69dc7f4b27c58490a446ea7a160c1820a6f81a2aa505c0d8709ff74c86.json#16d8df69dc7f4b27c58490a446ea7a160c1820a6f81a2aa505c0d8709ff74c86 | no blocking findings | 9397c858487fa8e0fadc305c4b91f077ba750c4253db435bfb44eb6965f8f656 |

## Verification

- Passed: 复审后严格类型检查和 35 项测试通过，快照与两份报告一致。
```

## 范围

```
设计 Pi 设置浮层，保留任务模式与已有评审设置。只设计新建默认值、资源限制及只读信息。当前 Guard 的目标、判据、授权与调度操作留在实例页。按用户新指令实施并测试，使用隔离配置。
```

## 目标

```
[
  {
    "id": "t2",
    "description": "Guard 模型和思考等级成对提交，取消不写入。默认监督方式、计划和派发只能影响新建实例，显式参数优先。"
  },
  {
    "id": "t3",
    "description": "子代理按角色显示模型来源、回合、超时、Token 预算和本机保留期。新启动使用明确指定的参数或已保存默认值，续接沿用原契约，策略修改不触发清理。"
  },
  {
    "id": "t1",
    "description": "/csl-settings 采用 Guard 风格的分栏或标签导航，展示 Guard 与 Subagent 配置、来源及生效范围，保留原有选项。"
  }
]
```
