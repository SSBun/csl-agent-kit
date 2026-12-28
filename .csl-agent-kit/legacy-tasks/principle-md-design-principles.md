---
legacy: true
task_id: principle-md-design-principles
reason: historical
source_sha256: f76b9fa8511f3c25e7b9afac649eb360abf810eaf44f8dfa1b7d9dd1e2c38c2c
---

# 创建 PRINCIPLE.md 设计原则文档

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-28 13:57)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/principle-md-design-principles/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/principle-md-design-principles/original.md)

```
# 创建 PRINCIPLE.md 设计原则文档

Status: Completed (2026-08-28 13:57)
Kind: Task

## Target
- [x] T1: 项目根目录存在 PRINCIPLE.md,以成稿(非模板、无占位)形式收录本会话讨论的设计原则:宿主无关 Skill 指令原则、任务文件是结果契约、强制理解先于编辑与不默认强制详细计划(含三点论据与判定式)
- [x] T2: 每条原则附设计理由,内容与对话中的论述一致,不引入未讨论过的新原则

## Scope

- 包含:项目根目录 PRINCIPLE.md 一份,中文成稿,收录本会话讨论的原则与理由。
- 排除:不改其它文件;不写入未讨论过的新原则或占位符。

## Plan

1. 整理本会话原则:宿主无关指令、结果契约、理解先于编辑。
2. 撰写成稿 PRINCIPLE.md。
3. 校验与对话论述一致,记录证据并完成。

## Result

- T1: 根目录 PRINCIPLE.md 存在,三章原则+一句话收束,无任何占位符(grep 【占位 命中 0)
- T2: 9 个对话关键论述(嵌套CLI四点理由/结果契约表/三点论据/判定式/升格为结果)grep 各命中 1 次
- Review gate: Skipped — 用户未要求对抗式评审或独立 Reviewer 批准

## Verification

- Passed: grep 校验:3 个原则章节存在;9 个关键句各命中 1 次;占位符 0 个
```

## 范围

```
- 包含:项目根目录 PRINCIPLE.md 一份,中文成稿,收录本会话讨论的原则与理由。
- 排除:不改其它文件;不写入未讨论过的新原则或占位符。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "项目根目录存在 PRINCIPLE.md,以成稿(非模板、无占位)形式收录本会话讨论的设计原则:宿主无关 Skill 指令原则、任务文件是结果契约、强制理解先于编辑与不默认强制详细计划(含三点论据与判定式)"
  },
  {
    "id": "t2",
    "description": "每条原则附设计理由,内容与对话中的论述一致,不引入未讨论过的新原则"
  }
]
```
