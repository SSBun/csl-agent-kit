---
legacy: true
task_id: open-guard-overlay-from-status
reason: historical
source_sha256: c05f5b4afe0d6c06059b32e0597b0fa8f64aae46e116151ecd760325e8a017f5
---

# 点击 Pi 的 Guard 状态在原会话中打开浮窗

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 10:59)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/open-guard-overlay-from-status/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/open-guard-overlay-from-status/original.md)

```
# 点击 Pi 的 Guard 状态在原会话中打开浮窗

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 10:59) |
| Artifacts | [Artifacts](../artifacts/open-guard-overlay-from-status/) |
| Kind | Task |

## Target
- [x] T1: 点击 Pi 底部 Guard 状态时，有一个 Guard 就打开与 /guard chat 相同的浮窗；有多个时可选择后在浮窗打开。
- [x] T2: 没有 Guard 时，点击状态在 Pi 内打开可取消的创建表单；填写名称后使用内置角色进入配置对话，并沿用显式启动监督。
- [x] T3: 状态栏点击不新建或切换终端；显式 Rex 打开命令继续可用。

## Scope

用户确认只修改 Pi 底部 Guard 状态的点击入口。无实例时用 Pi 名称表单，复用内置角色和显式启动步骤。保留已有键盘命令、面板实例行和 Rex 入口。

## Plan

1. 让底部状态、Pi 聊天命令和名称表单共用同一个弹窗入口，统一防止重复打开。
2. 用真实 Pi 交互模式和本机模拟模型核对鼠标、取消、已有单个及多个实例和 Rex 显式入口。
3. 更新使用说明，记录验证与评估。

## Execution Log

### 001 — 采用现有 Pi 浮窗

用户确认点击底部状态直达 Pi 内聊天或创建。原点击进入 Rex 导航。现将点击引到同一聊天入口，空列表时先收集名称。创建提交后保留原待配置步骤，关闭或取消时释放同一个弹窗操作。

### 002 — 原生鼠标与原路径回归

在 Pi 1.8.0 fullscreen 交互模式中向真实渲染器输入终端鼠标事件。验证无实例点击显示名称、取消后无进程或模型、填名称后进入同一未启动会话、单实例重开原聊天、多实例选择和取消。确认点击不调用 Rex 导航，显式 Rex 命令仍路由到原导航方法。独立回归验证键盘聊天、待处理中关闭、历史、只读和原有生命周期。通过严格 TypeScript 和差异空白检查。未操作物理终端或真实业务 Guard，未运行项目测试套件。

## Task Summary

**Pi Guard** 在[扩展入口](../../../pi/extensions/csl-guard.ts)复用同一个创建与聊天流程，底部状态点击进入 Pi 界面。**Guard 指南**更新[状态栏与 Rex 的入口区别](../../../pi/GUARDS.md)。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 统一现有名称输入、实例选择与浮窗，不增加窗口或持久状态。 | 需支持状态栏鼠标事件的 Pi fullscreen。 |
| 稳定性 | A | 用实际渲染器、隔离 Guard 和模拟模型验证取消、重复进入、单个和多个、主会话隔离及 Rex 路由。 | 未点击物理终端或实际调用 Rex。 |
| 完整性 | S | 零个、一个、多个及显式 Rex 入口均有运行观察，指南与入口匹配。 | 运行中的 Pi 要加载更新。 |

## Result

- T1: Pi 1.8.0 原生交互模式接收真实格式鼠标事件，单实例打开同一聊天，多实例显示可取消选择并打开选定实例；主会话草稿保留。证据 footer-interaction.json。
- T2: 零实例打开名称输入框，取消后无 Guard 或模型请求。填写后仅创建一个待配置实例，角色 Session Guard，未启用监督、没有计时。证据 footer-interaction.json。
- T3: 点击各分支没有调用 Rex 导航，显式 `/guard open` 和裸命令仍到达原导航出口，键盘聊天及生命周期回归通过。证据 footer-interaction.json、keyboard-chat-regression.json。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅将现有 Pi 底部点击改为复用聊天和创建入口，更新指南。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/open-guard-overlay-from-status/evidence/a7fb1b0c831637135a233a414fc11dcbd4f40f3c57a24edc43d01329a246d1d7.json#a7fb1b0c831637135a233a414fc11dcbd4f40f3c57a24edc43d01329a246d1d7
- Evidence: 真实 Pi SDK 1.8.0 和隔离模拟模型两组观察，严格 TypeScript 及差异检查。
- Result clarity: 有几个实例对应的窗口、名称表单与原显式 Rex 命令均明确。
- Bounded impact: 三个文件，聚焦原界面路由与说明，底层监督、Rex 导航和聊天实现未动。
- Low risk: 需要明确提交名字才创建待配置实例；鼠标操作不发指令、不启用监督，失败可取消恢复。
- Sufficient verification: 实际 Pi renderer 及 Guard IPC 覆盖入口、取消、已有实例、原命令和主会话草稿。
- Task fingerprint: 7588a2d19c959e13871a282ff13e5938c93f0aa03d7fb554ea5a8f555ccbb7eb

## Verification

- Passed: 最终内容与验证范围一致，类型、空白及两轮隔离观察通过，未操作实际 Rex 或运行项目测试套件。
```

## 范围

```
用户确认只修改 Pi 底部 Guard 状态的点击入口。无实例时用 Pi 名称表单，复用内置角色和显式启动步骤。保留已有键盘命令、面板实例行和 Rex 入口。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "点击 Pi 底部 Guard 状态时，有一个 Guard 就打开与 /guard chat 相同的浮窗；有多个时可选择后在浮窗打开。"
  },
  {
    "id": "t2",
    "description": "没有 Guard 时，点击状态在 Pi 内打开可取消的创建表单；填写名称后使用内置角色进入配置对话，并沿用显式启动监督。"
  },
  {
    "id": "t3",
    "description": "状态栏点击不新建或切换终端；显式 Rex 打开命令继续可用。"
  }
]
```
