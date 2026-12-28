---
legacy: true
task_id: change-guard-command-shortcut
reason: historical
source_sha256: 92193fde4ef186b7e5c43977b01d3dbe316680002ce124c0559cb5b51e386d4b
---

# 将 Guard 快捷键改为 Command Shift G

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 10:43)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/change-guard-command-shortcut/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/change-guard-command-shortcut/original.md)

```
# 将 Guard 快捷键改为 Command Shift G

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 10:43) |
| Artifacts | [Artifacts](../artifacts/change-guard-command-shortcut/) |
| Kind | Task |

## Target
- [x] T1: Guard 使用 Command+Shift+G，对应 Pi 的 super+shift+g；移除原 Ctrl+Shift+G 注册，同步使用说明，并核对新的注册不再与该内置搜索键冲突。

## Scope

仅调整 Guard 选择菜单的快捷键注册与使用说明。保留当前处理函数和其他未提交改动。

## Plan

1. 使用 Pi 已支持的 super 修饰键替换 Guard 注册，同步文档。
2. 通过真实 Pi SDK 加载扩展并检查注册及内置绑定冲突；比较本次差异，完成任务记录。

## Execution Log

### 001 — 明确快捷键格式

用户指定 Command+Shift+G。当前 Pi 1.8.0 文档支持 super 修饰键；原 ctrl+shift+g 与内置全文搜索的上一处匹配绑定重复。super 需要终端单独上报该修饰键，文档将明确此条件。本次不修改用户的键位配置，不操作实际 Guard，不运行单元测试或项目测试套件。

### 002 — 完成修改与 SDK 核验

仅将 csl-guard.ts 的注册字符串替换为 super+shift+g，保留原 choose 处理函数；GUARDS.md 同步 Command+Shift+G，并说明终端条件。Pi 1.8.0 真实 SDK 在临时目录加载当前扩展：注册键仅 super+shift+g，扩展错误、快捷键诊断、当前有效内置绑定冲突均为空；内置 searchPrevious 保持 shift+enter 与 ctrl+shift+g。未调用模型、未操作实际 Guard，临时目录已清理。差异空白检查通过；未验证硬件按键或运行测试套件。

## Task Summary

**Guard 扩展与指南**（[pi/](../../../pi/)）：Guard 选择菜单改用 Command+Shift+G，沿用原处理函数；指南同步 Pi 注册名与终端上报条件。此前同文件中的其他未提交工作保留。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用已有快捷键 API，只替换注册值并同步指南，无新增依赖或控制流程。 | 未发现本次改动中的多余结构。 |
| 稳定性 | A | 真实 Pi 1.8.0 SDK 加载成功；注册项正确，当前有效内置键位与诊断均无冲突，处理函数未变。 | 未验证硬件输入；终端必须上报 super，指南已说明，不影响已有命令入口。 |
| 完整性 | S | 新键位、旧注册移除、指南更新、内置搜索冲突核验均已完成。 | 未运行单元测试或项目测试；本次不涉及业务执行变化。 |

## Result

- T1: Pi 1.8.0 真实 SDK 加载当前 csl-guard.ts 后仅注册 super+shift+g；原 ctrl+shift+g 注册已移除，指南已更新为 Command+Shift+G；扩展错误、快捷键诊断和当前有效内置键位冲突均为零，内置 searchPrevious 仍保留 shift+enter、ctrl+shift+g。未验证硬件输入，未运行单元或项目测试。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 明确、局部且可逆的快捷键及使用说明修改。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/change-guard-command-shortcut/evidence/cc07be4bc971a5486bdbeb01ee62c74f51405a9072cc54aa2ed9b8de6e2cf40d.json#cc07be4bc971a5486bdbeb01ee62c74f51405a9072cc54aa2ed9b8de6e2cf40d
- Evidence: 本任务 Execution Log 002 与 Self Assessment；真实 SDK 只注册 super+shift+g，无加载错误或内置快捷键冲突。
- Result clarity: 用户明确指定 Command+Shift+G，Pi 对应 super 修饰键。
- Bounded impact: 仅改变 Guard 选择菜单的一处键位字符串和指南，原 choose 处理函数保留。
- Low risk: 失败最多影响可选快捷键，现有命令入口保留；不涉及权限、数据或实际 Guard 操作。
- Sufficient verification: 真实 Pi 1.8.0 SDK 加载、有效键位与冲突诊断核验、定向差异检查；硬件输入限制已在指南与任务中披露。
- Task fingerprint: 3fd8d8dcb6aea064215ced1026d352b0344578196cd579fb6a1d077bdd74cf53

## Verification

- Passed: 最终注册与文档一致，定向搜索无旧注册；git diff --check 通过；当前两文件已冻结为快照。真实 SDK 加载检查通过，未运行单元测试或项目测试。
```

## 范围

```
仅调整 Guard 选择菜单的快捷键注册与使用说明。保留当前处理函数和其他未提交改动。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Guard 使用 Command+Shift+G，对应 Pi 的 super+shift+g；移除原 Ctrl+Shift+G 注册，同步使用说明，并核对新的注册不再与该内置搜索键冲突。"
  }
]
```
