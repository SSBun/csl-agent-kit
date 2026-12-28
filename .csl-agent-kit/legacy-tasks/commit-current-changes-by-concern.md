---
legacy: true
task_id: commit-current-changes-by-concern
reason: historical
source_sha256: ba3b52d625d092d25eaff176202dbcf3eb25b86e26f07aca461bf522995bcae4
---

# 按关注点分组提交当前本地改动

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-20 15:56)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/commit-current-changes-by-concern/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/commit-current-changes-by-concern/original.md)

```
# 按关注点分组提交当前本地改动

Status: Completed (2026-08-20 15:56)
Kind: Task

## Target
- [x] T1: 当前所有 tracked 与 untracked 本地改动均被归入一个明确的逻辑关注点，且不存在遗漏或重复归属。
- [x] T2: 每个关注点分别形成一个内容内聚、无无关改动的 Git commit，并使用清晰的 conventional-style message。
- [x] T3: 提交后工作树干净，且最终 Git 历史可验证每个 commit 的文件与关注点边界。

## Plan

1. 分别提交 Pi 路径修复、规则重命名、review skill 替换、brainstorming 计划归档、模型预设、`/tasks` 输出、task 工作流和 Ponytail 报告。
2. 将跨功能 README、workspace Context 与 canonical task 元数据各自作为独立文档或治理提交。
3. 逐组核对暂存区后提交，最后验证提交历史、每个提交的文件边界与干净工作树。

## Result

- T1: 通过 git show --name-status 逐个检查 11 个新提交：全部原始 tracked/untracked 改动均已进入一个明确关注点，工作树在生命周期收尾前无残留。
- T2: git log 与逐提交 name-status 显示 11 个 conventional-style 提交，分别覆盖路径修复、规则迁移、review 替换、brainstorming、模型预设、tasks 输出、task 工作流、报告、README、Context 和任务元数据。
- T3: git status --porcelain=v2 无输出；git diff --check HEAD~11..HEAD 通过，逐提交文件边界已打印核对。
- Review gate: Skipped — 用户未要求独立 adversarial review。

## Verification

- Passed: 11 个分组提交已逐一核对 name-status；工作树无残留，聚合 diff 通过 whitespace check。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当前所有 tracked 与 untracked 本地改动均被归入一个明确的逻辑关注点，且不存在遗漏或重复归属。"
  },
  {
    "id": "t2",
    "description": "每个关注点分别形成一个内容内聚、无无关改动的 Git commit，并使用清晰的 conventional-style message。"
  },
  {
    "id": "t3",
    "description": "提交后工作树干净，且最终 Git 历史可验证每个 commit 的文件与关注点边界。"
  }
]
```
