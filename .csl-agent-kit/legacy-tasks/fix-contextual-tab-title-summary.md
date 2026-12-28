---
legacy: true
task_id: fix-contextual-tab-title-summary
reason: historical
source_sha256: 865d4b486f932c82f47db22bc06e8a0fb1c8e7e55fdd76f9f78ff0def1333b6f
---

# 让标签标题根据上下文生成有意义摘要

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-29 23:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-contextual-tab-title-summary/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-contextual-tab-title-summary/original.md)

```
# 让标签标题根据上下文生成有意义摘要

Status: Completed (2026-08-29 23:33)
Kind: Task

## Scope

- 确保 Pi 终端标签的每次标题更新都表达当前工作的明确主题，而不是复述或翻译最新用户回答。
- 不改变 Pi session metadata 或其他 Agent Hooks 行为。

## Target
- [x] T1: 当最新用户消息只是「确认」等无独立语义的简短回答时，标签标题不会直接使用该回答，而会结合相关会话上下文生成有意义的摘要标题
- [x] T2: 每个更新后的标签标题都具有明确含义并说明当前正在处理的工作；标题更新决策结合相关会话上下文，不把最新用户回答本身当作待总结的主题

## Plan

1. 让标题决策先识别完整会话中的当前工作，再判断最新消息是否改变、细化或仅回应这项工作。
2. 收紧有效标题边界，同时保留真正以确认、审批等为工作主题的标题。
3. 用回答、选择、任务细化和任务切换场景验证整体策略，并运行允许的质量检查。

## Result

- T1: 截图中的「confirm」/「确认」坏输出现被确定性拒绝，生成提示明确要求从较早会话上下文提炼主题；行为 smoke 保留「悬浮学习卡片」与合法主题「确认流程」
- T2: 标题模型现在同时接收当前标题与完整有界会话，先识别当前工作并判断最新消息的角色；原标题仍准确时显式保持并重新应用，任务细化或切换时才更新，无清晰主题时不写入；smoke 覆盖回答、选择、细化、切换及真正的确认流程主题
- Review gate: Skipped — 用户未要求独立 Reviewer、对抗性审查或双 Agent 审批

## Verification

- Passed: 源文件与回归文件通过 node --check；行为 smoke 验证保持、上下文细化、任务切换、无历史保持、短含混输出拒绝及 24 码点上限；Hook valid/supported/active；skill-quality 0 failed（仅既有 1281-token warning）；Context、Lessons 与 git diff 校验通过；按用户规则未运行单元测试
```

## 范围

```
- 确保 Pi 终端标签的每次标题更新都表达当前工作的明确主题，而不是复述或翻译最新用户回答。
- 不改变 Pi session metadata 或其他 Agent Hooks 行为。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当最新用户消息只是「确认」等无独立语义的简短回答时，标签标题不会直接使用该回答，而会结合相关会话上下文生成有意义的摘要标题"
  },
  {
    "id": "t2",
    "description": "每个更新后的标签标题都具有明确含义并说明当前正在处理的工作；标题更新决策结合相关会话上下文，不把最新用户回答本身当作待总结的主题"
  }
]
```
