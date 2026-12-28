---
legacy: true
task_id: guard-preview-command-completion
reason: historical
source_sha256: 8e30dd1ebfecb9b1ba16d31a1d6de7aa357af62776f416d57875fc2ad634fa9f
---

# 为 Guard 预览输入框添加命令和场景补全

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 18:49)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-preview-command-completion/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-preview-command-completion/original.md)

```
# 为 Guard 预览输入框添加命令和场景补全

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 18:49) |
| Kind | Task |

## Plan

在预览输入框按命令上下文提供候选，核对键盘、窄屏和原有快捷键。

## Execution Log

### 001 — 输入路径

预览使用独立 Editor，浮窗渲染器与正式入口共享。为预览提供单独的候选数据和键盘处理，避免依赖原生编辑器对空格的触发规则。

### 002 — 验证补全交互

离屏操作 GuardPreview，确认 / 显示 12 个命令，/sam 经 Tab 进入 11 个场景选项，re 筛选后向下选择并补全 retry，提交进入 Retrying。/replay 显示 9 项，Esc 后 Tab 切至 Progress。浅色 34 列下向上循环选择 stopped，光标和候选可见。

## Task Summary

**预览命令** [扩展](../../../pi/extensions/) 在单行命令末尾提供命令、场景和思考等级的前缀筛选，支持方向键、Tab 和 Esc。

**候选列表** [浮窗](../../../pi/lib/) 根据预览专属数据在输入框上方显示候选、说明及选择序号。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用已有输入框和预览的显示区域 | 命令描述需随预览命令维护 |
| 稳定性 | A | 验证 Esc 与 Tab 交接和窄屏选中项 | 未实机操作终端 |
| 完整性 | A | 两个场景命令及前缀筛选、上下键已渲染 | 仅覆盖单行末尾补全 |

## Target
- [x] T1: 预览聊天框支持斜杠命令补全，/sample 和 /replay 后可筛选并补全场景，保留原有交互。

## Result

- T1: GuardPreview 实际离屏渲染验证命令和场景筛选、双向选择、Tab 补全、回车提交和 Esc 后恢复切页。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 预览专属键盘与显示交互
- Snapshot: 34ba61e991fda77533bc281d7ff8a446f98d38ac8b51b36e80afc7b01f1b8a40  pi/extensions/csl-guard-preview.ts bd72ddc4845dbab9791b3194d840d16c1b745d9e9e8ecf5bce2de6f047fd8654  pi/lib/guard-overlay.ts
- Evidence: 日志 002
- Result clarity: 命令和场景选择行为明确
- Bounded impact: 菜单仅在预览有候选时出现
- Low risk: 仅修改预览输入草稿，Tab 不执行命令
- Sufficient verification: 暗色和窄屏浅色预览离屏渲染及按键检查
- Task fingerprint: e41025e82b9f1fcc755d53ef30b543301d0134a8c5ba922fca9a2972ccc84e00

## Verification

- Passed: 差异检查通过，未运行项目测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "预览聊天框支持斜杠命令补全，/sample 和 /replay 后可筛选并补全场景，保留原有交互。"
  }
]
```
