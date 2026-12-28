---
legacy: true
task_id: prefer-overlay-for-guard-chat
reason: historical
source_sha256: ed1d811eacecee5c5e3445239f1930d801dbc0bfbb624ca029edb6db469f02a2
---

# 让 Pi 的 Guard 默认入口统一打开聊天浮窗

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 17:04)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/prefer-overlay-for-guard-chat/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/prefer-overlay-for-guard-chat/original.md)

```
# 让 Pi 的 Guard 默认入口统一打开聊天浮窗

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 17:04) |
| Artifacts | [Artifacts](../artifacts/prefer-overlay-for-guard-chat/) |
| Kind | Task |

## Target
- [x] T1: 点击统一面板里的 Guard 行时，在当前 Pi 会话打开该 Guard 的聊天浮窗，不创建或切换到 Rex 终端。
- [x] T2: Pi 底部 Guard 状态和无参数 /guard 都使用浮窗流程。有多个 Guard 时可选，没有 Guard 时可进入现有的名称配置流程。
- [x] T3: 默认界面不提供打开独立 Guard 终端的入口。保留显式调用的 Rex 兼容命令及现有 Guard 会话、配置和监督逻辑。
- [x] T4: 截图所示 Guards 区块的标题和内置操作提示显示英文，用户配置的名称和角色按原文显示。
- [x] T5: Guards 区块采用用户选定的 A 方案，青色标题，琥珀色表示等待，绿色表示定时检查，粉红色表示需要关注，状态同时用文字标明。

## Plan

1. 将面板、状态栏、无参数命令和管理菜单的默认聊天动作接入同一个浮窗。
2. 实现选定配色与英文展示，保留现有 Rex 兼容指令。
3. 用隔离 Pi 验证实际点击、键盘、终端调用和渲染结果。

## Execution Log

### 001 — 等待配色选择

用户确认了默认聊天入口和 Guards 区块的英文范围，并要求先看配色再决定。已制作一份 [Guards 面板配色 HTML](../artifacts/prefer-overlay-for-guard-chat/specs/guard-panel-colors.html)，用相同的示例行对比 A 状态优先、B 多彩字段和 C 整行呼应。

### 002 — 选定 A 方案

用户回复 A，采用青色标题、琥珀色等待、绿色定时检查、粉红色需关注。配色只覆盖 Guards 区块，浮窗继续使用现有语言。

### 003 — 核对 Pi 的实际行为

隔离 Pi 1.8.0 的 fullscreen 模式接收实际鼠标事件。面板行打开对应 Guard，底部状态保留空状态和选择流程。fullscreen 与 regular 均验证无参数命令、管理菜单、英文状态、浅色和深色配色，以及已运行 Guard 的会话和下次唤醒时间。用替身观察显式 Rex 命令保留原调用，默认流程没有调用 Rex。手动派发回归与类型检查通过。

## Task Summary

**Pi 面板** [csl-guard.ts](../../../pi/extensions/csl-guard.ts) 统一 Guard 聊天入口与现有浮窗，应用 A 方案和英文内置文案。

**Rex 导航** [navigation.js](../../../bin/guards/navigation.js) 移除原先由无参数命令触发的部署窗口启动器，兼容命令沿用已有 Guard 的窗口导航。

**使用说明** [GUARDS.md](../../../pi/GUARDS.md) 记录默认浮窗入口、状态颜色和显式 Rex 命令。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 面板行、默认命令和管理菜单沿用现有 `openChat`、选择器和名称输入框，删除独立的默认 Rex 启动路径。 | 配色只用于 Guard 区块。 |
| Stability | A | [隔离 Pi 运行观察](../artifacts/prefer-overlay-for-guard-chat/evidence/pi-observations.json) 覆盖两种终端模式、定时状态和派发回归。 | 使用 Rex 启动器替身，未打开实际 Rex 窗口。 |
| Completeness | A | 实际点击命中指定实例。无参数入口覆盖零、一、多个 Guard，英文提示、用户名与角色、配色和窄宽度均经核对。 | 当前业务会话尚未加载修改。 |

## Result

- T1: fullscreen 实际点击第二个 Guard 行，直接打开对应的原浮窗。默认入口零 Rex 调用。
- T2: 无参数 /guard 在零实例时显示可取消的名称输入，在单实例时进入原聊天，多实例时打开选择器。底部状态在 fullscreen 也经过相同流程。
- T3: 管理菜单默认使用 chat。显式 open 和 attach 路由到既有 Rex 启动器替身。打开当前已运行 Guard 后原会话文件和下次唤醒不变。
- T4: fullscreen 显示 Click a Guard to chat，regular 显示 Use /guard to chat。英文状态和更多行提示正常显示，中文名称、角色和最近行动保持原文。
- T5: 验证实际 ANSI 标题青色、等待琥珀色、定时绿色、需关注粉红色。浅色主题使用同色系深色，52 列宽度仍保留长名称行的状态。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 将默认查看动作接入已有浮窗，变更限定在入口、Guard 区块渲染和使用说明。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/prefer-overlay-for-guard-chat/evidence/205881d44f12e26cc376e2b970c88dce1de185211a278b0d9039a0d132fd7c58.json#205881d44f12e26cc376e2b970c88dce1de185211a278b0d9039a0d132fd7c58
- Evidence: 独立 Pi 1.8.0 观测保存在 evidence/pi-observations.json，另有 HTML 预览及用户选择。
- Result clarity: 原始需求和英文范围已确认，并明确选择预览 A。
- Bounded impact: 默认路由共用原 openChat，独立窗口仍由显式兼容命令触发，监督执行逻辑未改变。
- Low risk: 面板和命令路由变更可逆，不改变授权、投递或监督计时机制。
- Sufficient verification: 隔离 Pi 的 fullscreen 和 regular 路径、真正 TUI 鼠标事件、颜色和不同宽度、Rex 调用替身及派发回归均已观察。
- Task fingerprint: 3e9658f31f2ad3efc598048f25ff7ec00707af911add473bb469c0349df1fe33

## Verification

- Passed: 核对快照的代码、指南、HTML 和观测证据。Node 语法、严格 TS 类型与 Git 空白检查通过。Rex 兼容命令以替身验证，未运行项目测试套件，也未重新加载业务 Pi 会话。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "点击统一面板里的 Guard 行时，在当前 Pi 会话打开该 Guard 的聊天浮窗，不创建或切换到 Rex 终端。"
  },
  {
    "id": "t2",
    "description": "Pi 底部 Guard 状态和无参数 /guard 都使用浮窗流程。有多个 Guard 时可选，没有 Guard 时可进入现有的名称配置流程。"
  },
  {
    "id": "t3",
    "description": "默认界面不提供打开独立 Guard 终端的入口。保留显式调用的 Rex 兼容命令及现有 Guard 会话、配置和监督逻辑。"
  },
  {
    "id": "t4",
    "description": "截图所示 Guards 区块的标题和内置操作提示显示英文，用户配置的名称和角色按原文显示。"
  },
  {
    "id": "t5",
    "description": "Guards 区块采用用户选定的 A 方案，青色标题，琥珀色表示等待，绿色表示定时检查，粉红色表示需要关注，状态同时用文字标明。"
  }
]
```
