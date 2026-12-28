---
legacy: true
task_id: migrate-project-sop-directory
reason: historical
source_sha256: 5054f56ade6dad221340a6fc9ffa0d9cfa1f47abedc133ffd209aa560b1c6e20
---

# 统一项目 SOP 存储目录

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-01 16:17)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/migrate-project-sop-directory/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/migrate-project-sop-directory/original.md)

```
# 统一项目 SOP 存储目录

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-01 16:17) |
| Artifacts | [Artifacts](../artifacts/migrate-project-sop-directory/) |
| Kind | Task |

## Target
- [x] T1: 项目 SOP 从 .csl-agent-kit/sops 读取，相关入口与说明保持一致，现有项目 SOP 内容保留。

## Plan

1. 将摘要和候选发现入口切换至统一目录，同步现有测试夹具与技能说明。
2. 执行语法、路径一致性及技能质量检查，核对实际入口输出。

## Execution Log

### 001 — 确认迁移范围

用户已确认迁移目标。摘要脚本与候选加载器是两个读取入口，Pi 通过后者读取项目 SOP。当前工作区旧目录与新目录均不存在，没有现有项目 SOP 需要搬移。仅切换项目路径，用户及内置来源、覆盖顺序保持不变。工作区已有其他未提交修改，本任务不改动这些内容。

### 002 — 路径切换与检查

摘要与候选加载器已切换为 `.csl-agent-kit/sops`，现有 CLI 和 Pi 测试夹具同步更新。逐行 diff 核对确认覆盖算法与用户、内置路径未修改。Node 与 Bash 语法检查通过，实际执行两个发现入口均正常，当前工作区加载到 38 个内置或用户 SOP，项目来源为空，与无项目 SOP 的现场一致。未运行测试套件。Skill Quality 无失败，保留 2237 token 的上下文预算警告；该警告影响加载体积，不影响本次路径替换。`git diff --check` 通过。

## Task Summary

**SOP 管理**：[agent-sops](../../../skills/meta/agent-sops/) 的摘要与候选加载器统一使用项目新目录，技能说明同步标明切换状态。

**现有测试夹具**：[tests](../../../tests/) 中的 CLI 覆盖顺序及 Pi 项目 SOP 场景改用新目录；本次未运行测试。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 仅替换两个读取路径并同步说明与既有夹具，无兼容双读或新依赖。 | 未发现实质缺口。 |
| 稳定性 | A | diff 核对用户、内置路径及覆盖算法保持不变；语法检查和当前工作区入口执行通过。 | 未运行测试套件，当前工作区无项目 SOP，未观察非空项目目录场景。 |
| 完整性 | A | 两个读取入口及直接 Pi 消费链已核对；说明和现有夹具同步；当前无文件待搬移。 | 未验证已运行会话刷新；技能有上下文预算警告。 |

## Result

- T1: 两个发现入口均改用 .csl-agent-kit/sops；Pi 调用共享加载器；说明与既有夹具一致。diff 确认用户、内置路径和覆盖算法未变。当前无项目 SOP 需搬移。语法、实际入口执行、skill-quality（仅预算警告）及 diff --check 通过；未运行测试套件或非空项目目录场景。
- Review gate: Skipped — R1：机械路径替换，完成静态和实际入口检查，无独立审查义务
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 项目目录的机械替换，两个读取入口及直接消费链已确认
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/migrate-project-sop-directory/evidence/d5dd919ac6dd5f6070159409cbbfbfe4581d61db72cba75292ec5d3a2742ed4c.json#d5dd919ac6dd5f6070159409cbbfbfe4581d61db72cba75292ec5d3a2742ed4c
- Evidence: T1 的 diff、语法、入口执行和质量检查记录
- Result clarity: 目标为唯一新项目目录，用户已确认，不提供旧路径双读
- Bounded impact: 仅两个路径表达式，Pi 复用加载器，Hook 调用摘要脚本，覆盖算法保持原样
- Low risk: 无现有项目 SOP，无文件搬移或删除；代码替换可逆，不修改用户路径
- Sufficient verification: 逐行 diff 和路径检索确认新目录及保留算法，语法检查与实际入口运行通过；未运行测试套件
- Task fingerprint: 3d8f9d7530c3292192e5d7620c58c468f8a2f11594865fb3c64cb56fa14f3da4

## Verification

- Passed: 最终 diff --check 通过，任务快照覆盖全部五个改动文件；T1 观察与当前改动一致，当前无文件待搬移；未运行测试，保留非空项目场景及会话刷新验证限制
```

## 目标

```
[
  {
    "id": "t1",
    "description": "项目 SOP 从 .csl-agent-kit/sops 读取，相关入口与说明保持一致，现有项目 SOP 内容保留。"
  }
]
```
