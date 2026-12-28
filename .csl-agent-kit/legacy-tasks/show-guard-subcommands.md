---
legacy: true
task_id: show-guard-subcommands
reason: historical
source_sha256: f7b2349688470d52ff2a6320843ce009602de30b441747fb63ef7786e8da20d9
---

# 为 Pi Guard 显示子命令提示

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 15:57)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/show-guard-subcommands/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/show-guard-subcommands/original.md)

```
# 为 Pi Guard 显示子命令提示

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 15:57) |
| Kind | Task |

## Target
- [x] T1: 在 Pi 输入 /guard 及空格后，原生命令补全显示 create 和 chat；输入前缀可以筛选它们。
- [x] T2: 命令选择后可按原入口使用，保留已有无参数行为和其他子命令的执行方式。
- [x] T3: 点击 Pi 命令列表中的 `/guard` 会展示所有已支持的子命令及参数提示，键入 `/guard ` 同样支持全文候选和前缀筛选。选择只填入命令，由用户提交执行。
- [x] T4: 说明主 Agent 回复期间是否可以提交 Guard 命令，以及 Guard 自身忙碌或目标等待确认时的限制。

## Execution Log

### 001 — 补齐命令提示

通过 Pi SDK 加载变更前的 `/guard`，原生补全器在尾随空格后返回无建议。现有命令已实现 `create` 和 `chat`，缺少补全注册。为这两个入口增加原生补全，将名称提前放在命令说明中。实际 Pi 编辑器在输入 `/guard ` 后渲染两个选项，原生补全器验证 `cr`、`ch` 和插入文本。已经输入的 Guard ID、JSON 和其他参数不会被建议覆盖。命令 handler 保留原样。TypeScript 语法及空白核验通过，未运行项目测试套件或启动真实 Guard。

### 002 — 扩展到全部子命令和鼠标入口

用户要求点击 `/guard` 时看到所有子命令，并询问回复期间能否执行。核对真实处理器的 15 个名称，包括 `attach` 别名与 `manage` 菜单。鼠标选择命令名时 Pi 原生编辑器填入文本并关闭旧列表。本次通过官方补全扩展接口在该次填入后显示子命令选择器。选择只更新草稿，取消保留草稿，直接回车提交裸命令走原入口。实际 Pi 编辑器在内存终端上验证鼠标选择、填入、取消、参数列表、前缀和既有回车；宿主分发用流式状态和本地替身验证命令进入扩展回调，未进入消息队列。源码另核对 Guard 自身 `BUSY`、目标等待确认与未决投递门控。严格 TypeScript 检查通过。未运行项目测试、真实终端点击或真实 Guard。

## Task Summary

**Pi Guard 命令**在[命令注册](../../../pi/extensions/csl-guard.ts)中提供 15 个子命令的参数补全。鼠标点选命令名后打开列表并按选择预填草稿。[操作指南](../../../pi/GUARDS.md)说明补全和回复期间的行为。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 共用一份子命令列表和 Pi 原生选择器。 | 使用当前 Pi 已提供的补全接口。 |
| 稳定性 | A | SDK、编辑器鼠标事件、流式命令入口及严格类型检查通过。 | 未操作用户物理终端或真实 Guard。 |
| 完整性 | S | 15 个已有子命令、可选和必需参数、筛选和点击选择均核对。 | 命令参数只提示语法，ID 和 JSON 仍由用户提供。 |

## Result

- T1: 当前编辑器显示 create 与 chat，参数补全按前缀筛选。
- T2: 选择只插入参数，原有裸命令进入 handler，自定义 ID 或 JSON 无错误候选。
- T3: 鼠标选中 /guard 打开包含 15 项的 Pi 选择器，选择只填草稿，取消不清理已有命令。键盘补全同样返回 15 项。
- T4: AgentSession 的流式分支直接分发扩展命令，另外通过真实分支核对目标及 Guard 自己的执行限制，并在指南中说明。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 限定为当前 Guard 的命令选择、发现和使用说明。
- Snapshot: pi/extensions/csl-guard.ts 22dff2a56cd1842f439e0e683963aa8cbe9fb568ccdc289695ed78e16f7a7d39; pi/GUARDS.md abf64ffabd5aa0d21a55bc93cd258c5ecd989db79a04682f143b9c4615bd7edf
- Evidence: 任务日志 002 的 Pi SDK、原生编辑器鼠标事件、流式命令入口和严格类型检查。
- Result clarity: 点击或输入时展示全部现有子命令，说明执行时机。
- Bounded impact: 只拦截补全后的单行 /guard 草稿，其余补全和 Guard 处理器沿用现有逻辑。
- Low risk: 选择只预填命令，不执行生命周期操作。
- Sufficient verification: 实际 Pi 编辑器覆盖选择、取消、裸命令提交、前缀和其他命令。
- Task fingerprint: c7cc89e69d8a4ce93171fad8f97cd49153a0880e689a212e513f3daee3bb7efd

## Verification

- Passed: 最终文件的严格 TS 检查、差异空白、Pi SDK 鼠标模拟、命令提示及流式分发观察通过。未运行项目测试、真实业务 Guard 或物理终端。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在 Pi 输入 /guard 及空格后，原生命令补全显示 create 和 chat；输入前缀可以筛选它们。"
  },
  {
    "id": "t2",
    "description": "命令选择后可按原入口使用，保留已有无参数行为和其他子命令的执行方式。"
  },
  {
    "id": "t3",
    "description": "点击 Pi 命令列表中的 `/guard` 会展示所有已支持的子命令及参数提示，键入 `/guard ` 同样支持全文候选和前缀筛选。选择只填入命令，由用户提交执行。"
  },
  {
    "id": "t4",
    "description": "说明主 Agent 回复期间是否可以提交 Guard 命令，以及 Guard 自身忙碌或目标等待确认时的限制。"
  }
]
```
