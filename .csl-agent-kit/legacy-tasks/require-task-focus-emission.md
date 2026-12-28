---
legacy: true
task_id: require-task-focus-emission
reason: historical
source_sha256: f528e4445f6867f3db5f2b78616162988055bf11b3d5d905215aeb5399f6ef5c
---

# 任务工作流要求真实发出 task\_focus 调用

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-27 16:34)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/require-task-focus-emission/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/require-task-focus-emission/original.md)

```
# 任务工作流要求真实发出 task_focus 调用

Status: Completed (2026-08-27 16:34)
Kind: Task

## Target
- [x] T1: task/task-plan/task-queue 三个 SKILL.md 与 super-agent/AGENTS.md 的 focus 指示从可选措辞升级为必须真实发出调用，且原子化到同一回复批次
- [x] T2: 行为契约文件保持不含 task_focus（测试约束），csl-tasks validate 通过

## Result

- T1: rg 确认 task/task-plan/task-queue SKILL.md 与 super-agent/AGENTS.md 四处均含 emit/actually emitted 硬化措辞，task SKILL.md 新增步骤4原子批次+失败披露，Completion 新增绑定确认门禁并已重排序号
- T2: workspace-workflow-gates.md 与 alignment protocol grep -c task_focus 均为0（测试约束安全）；csl-tasks validate/check 通过；skill-quality gate 0 failed（1条既有 context-budget 警告）；按用户规则未运行测试套件
- Review gate: Skipped — 用户未要求独立评审工作流

## Verification

- Passed: 静态检查：rg 措辞就位、contract/protocol grep -c task_focus=0、validate/check JSON valid:true、skill-quality 门禁 0 failed
```

## 目标

```
[
  {
    "id": "t1",
    "description": "task/task-plan/task-queue 三个 SKILL.md 与 super-agent/AGENTS.md 的 focus 指示从可选措辞升级为必须真实发出调用，且原子化到同一回复批次"
  },
  {
    "id": "t2",
    "description": "行为契约文件保持不含 task_focus（测试约束），csl-tasks validate 通过"
  }
]
```
