---
legacy: true
task_id: fix-skill-audit-findings
reason: historical
source_sha256: 07502953a073baef6f4ccacac5b1175a00fce6e8d807ef675be2661e5d477649
---

# 修复 A01–A20 全部 Skill 审计问题

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-09-11 18:18)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-skill-audit-findings/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-skill-audit-findings/original.md)

```
# 修复 A01–A20 全部 Skill 审计问题

Status: Blocked (2026-09-11 18:18)
Kind: Task
Parent: commit-baseline-and-fix-skill-audit

## Scope

- 依据 `audit-all-skill-portfolio` 的 A01–A20 修复行为与契约；基线提交为 `20583fbcf0f0cae3f9e53496d94e2175eb4a1a13`。
- 保留全部现有 Skill 能力和命名，不执行有条件的包合并、删除或拆分分发，不推送或发布。
- 修复涉及 Hook 权限状态、文件路径边界、图像数据保真与失败状态，不能仅凭语法通过宣称修复验证充分。

## Plan

1. 明确本轮相关回归测试及自测的运行授权；当前用户规则要求每次请求明确允许后才能执行。
2. 修复运行行为与资源检查问题，同时补充针对性回归用例；统一迁移、Context 保留与权限边界，同步依赖这些契约的消费者。
3. 修复其余文档／路由一致性，逐包运行 skill-quality，更新受影响 Context Packs 并校验；保留 A01–A20 的逐项证据。
4. 主 Agent 自检后按 R2 进入 fresh 只读 task-review，修复确认问题，复核当前内容后完成。

## Block

- Reason: 基线提交已完成；当前请求未明确授权测试，而本轮权限与数据完整性修复需要针对性回归证据。尚未开始交付物编辑，等待用户决定测试权限。
- Unblock when: 用户明确授权本轮相关回归测试／自测，或明确要求不运行测试并接受另行确定的可观察非测试验证方案；不得把一般修复授权推断为测试授权。

## Target

- [ ] T1: A01–A10 的运行行为、边界检查、错误状态和质量发现问题已修复，并逐项验证。
- [ ] T2: A11–A20 的迁移副作用、Context 保留、授权、职责和文档一致性问题已修复，并逐项验证。
```

## 范围

```
- 依据 `audit-all-skill-portfolio` 的 A01–A20 修复行为与契约；基线提交为 `20583fbcf0f0cae3f9e53496d94e2175eb4a1a13`。
- 保留全部现有 Skill 能力和命名，不执行有条件的包合并、删除或拆分分发，不推送或发布。
- 修复涉及 Hook 权限状态、文件路径边界、图像数据保真与失败状态，不能仅凭语法通过宣称修复验证充分。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "A01–A10 的运行行为、边界检查、错误状态和质量发现问题已修复，并逐项验证。"
  },
  {
    "id": "t2",
    "description": "A11–A20 的迁移副作用、Context 保留、授权、职责和文档一致性问题已修复，并逐项验证。"
  }
]
```
