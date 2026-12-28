---
legacy: true
task_id: guard-terminal-prototype
reason: historical
source_sha256: 316d370da80ee3e684045d56db26011fc4926783d68c986f0c327bf8c322a58a
---

# Guard 原生终端浮层原型

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-10 13:19)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-terminal-prototype/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-terminal-prototype/original.md)

```
# Guard 原生终端浮层原型

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-10 13:19) |
| Artifacts | [Artifacts](../artifacts/guard-terminal-prototype/) |
| Kind | Task |

## Scope

交付独立 Pi 终端设计原型，沿用已确认 HTML 的信息结构，并适配字符网格；全英文，示例状态和配置，不接入实际 Guard，不修改其连接与控制逻辑。

## Target
- [x] T1: 在 Pi 内提供可打开的全英文 Guard 终端原型，包含固定顶部状态及配置、彩色分组、独立消息滚动和输入区，使用示例数据供真实终端评审，不接入实际 Guard。

## Plan

1. 通过独立预览命令加载原生浮层。
2. 用当前 Pi SDK 核对固定顶部、交互、模式与尺寸边界。
3. 保存可复核证据和打开方式，完成原型交付。

## Decisions

用户在了解终端适配限制及原型范围后明确要求实施。新增 `/guard-preview`，与实际 `/guard` 命令分离；使用 Pi 自带组件，不新增运行依赖。当前宿主为 Pi 1.9.0，仓库本地旧版类型依赖不作为该宿主 API 的依据。

## Execution Log

### 001 — 原生原型与宿主验证完成

新增独立扩展，支持固定顶部状态及配置、两列或四列自适应、语义配色、三个视图、Editor 输入、ScrollView 分页和全屏点击。状态、模型标签、thinking 和周期变更只修改页面内存，关闭即丢弃。没有修改真实 Guard 或现有待提交变更。

已在当前 Pi 1.9.0 SDK 的实际 InteractiveMode 中运行，终端输入及输出由隔离合成终端提供。验证全屏和普通模式、恢复及停止、周期和 thinking 更新、消息反馈、视图切换、分页时顶部不变、全屏鼠标点击、38–170 列输出、不同终端行高下的安全降级、英文文案，以及关闭后主输入框草稿和模型上下文保留。证据见 [observations.json](../artifacts/guard-terminal-prototype/evidence/observations.json)。初次分页观察误把翻一页当成必须到顶；改为验证滚动偏移减少且顶部相同。初次消息观察因窄屏换行未匹配完整句；改为结合可见反馈和当前消息原文核对。改为真实 SGR 输入验证全屏鼠标路由后也通过。

仓库本地旧类型对 ScrollView 等当前 API 报错；读取当前宿主声明后，针对 Pi 1.9.0 的严格类型检查通过。没有运行单元测试或项目测试套件。尚未在用户当前可见终端加载；需要用户完成本轮后执行 `/reload` 和 `/guard-preview`。

## Task Summary

**Pi 终端预览扩展**：[pi/extensions](../../../pi/extensions/) 新增 `csl-guard-preview.ts`，注册独立原型命令，用原生组件提供固定状态配置区、消息视口、输入区及本地示例交互。

**原型交付与证据**：[原型资料](../artifacts/guard-terminal-prototype/) 保存使用说明、隔离 SDK 观察脚本、当前宿主类型检查配置、结构化结果和宽窄窗口 ANSI 输出。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| Simplicity | S | 单扩展文件复用 Editor、ScrollView、Text；仅注册命令，无业务服务、外部依赖或后台资源。 | 原型有自己的示例状态，正式接入需要单独设计数据适配。 |
| Stability | A | 当前宿主严格类型检查与实际 InteractiveMode 交互观察通过；窄屏、分页、全屏鼠标和普通模式键盘有证据。 | 使用合成终端而非当前用户可见终端；其他版本和主题未全面验证。 |
| Completeness | S | 固定顶部状态及配置、彩色分组、消息滚动、输入区、英文及打开说明均交付并验证。 | 真实 Guard 集成明确排除；用户需 reload 后评审视觉效果。 |

## Result

- T1: 当前 Pi 1.9.0 实际 InteractiveMode 成功加载 /guard-preview；固定顶部状态及配置、彩色分组、独立分页、消息输入、配置更新、视图切换、全屏鼠标及普通模式键盘均有观察证据；关闭后主会话草稿与上下文保留。全英文、无模型或真实 Guard 调用。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 独立示例 UI 扩展，仅通过用户命令开启，变更不进入 Guard 业务控制路径。
- Snapshot: pi/extensions/csl-guard-preview.ts sha256:c76bdea9c70a4555f71b7b77345011ed410b8c75e6aa017d57c9d8f1a2b69f7b; usage.md sha256:51ab6d0206f18f655faa5a876bfc617b3cc64ea6ba5fa254fbbfbe3586888ad2; observations.json sha256:e88395b0660457f2cb0b7c4d2306fa79a76c22bb6cc4a1259bbb7378e8bfc66f
- Evidence: Execution Log 001；evidence/observations.json；当前宿主 tsc strict 检查退出 0。
- Result clarity: 用户明确确认终端适配及示例原型范围；接受保留固定顶部、彩色分组和消息输入。
- Bounded impact: 仅新增命令及其本地 UI 状态；无真实 Guard 引用、网络、持久写入或现有组件改动。
- Low risk: 状态变更仅存在当前预览实例；关闭即丢弃；窗口过小安全提示，不影响业务 Guard。
- Sufficient verification: 当前 SDK InteractiveMode 全屏及普通模式观察，状态和配置命令、分页、真实 SGR 点击、尺寸边界、上下文隔离及严格类型检查均通过。
- Task fingerprint: b1768c04f2516abcfd3ef4397feb42c75c9f477e5c8f7c0cec078f9f146d5aac

## Verification

- Passed: 核对当前内容哈希与交付范围；SDK 观察结果通过，宿主类型检查通过；未运行单元或项目测试；尚未在用户可见终端加载，需 /reload 后 /guard-preview。
```

## 范围

```
交付独立 Pi 终端设计原型，沿用已确认 HTML 的信息结构，并适配字符网格；全英文，示例状态和配置，不接入实际 Guard，不修改其连接与控制逻辑。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在 Pi 内提供可打开的全英文 Guard 终端原型，包含固定顶部状态及配置、彩色分组、独立消息滚动和输入区，使用示例数据供真实终端评审，不接入实际 Guard。"
  }
]
```
