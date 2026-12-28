---
legacy: true
task_id: remove-legacy-project-memory-files
reason: historical
source_sha256: c677e98af689c25115509825b998b0bb863d78dd9f8319db8ab552219f361715
---

# 删除旧版项目记忆文件

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 12:38)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-legacy-project-memory-files/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-legacy-project-memory-files/original.md)

```
# 删除旧版项目记忆文件

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 12:38) |
| Kind | Task |

## Scope

清理当前仓库的旧版 Markdown 项目记忆目录，涵盖索引及所有条目。删除在本地工作树中进行。新版项目身份、SQLite 数据库、用户级旧记忆和历史任务证据均在范围之外。

## Target
- [x] T1: 当前仓库中的旧版项目记忆文件已全部删除，新版记忆系统及其数据保持可用。

## Plan

1. 核对旧版项目目录的实际文件与 Git 清单，确认文件可恢复。
2. 删除确认范围内的文件和空目录，核对 Git 差异并运行新版项目记忆查询。

## Execution Log

### 001 — 确认清理范围

刚才讨论的旧记忆目录包含一个索引和十个条目。共十一份文件由 Git 跟踪，目录无额外文件，删除前无本地差异。新版 CLI 使用独立的项目身份文件和用户根下的 SQLite。历史任务和迁移证据归档中的实验样本不属于项目记忆目录。

### 002 — 删除并验证

删除这十一份 Markdown 文件及两个空目录。Git 差异仅记录这些文件的工作树删除。删除前后核对项目身份文件和 SQLite 文件的 SHA-256，一致。删除后运行新版 CLI 的仅项目范围查询，返回有效 JSON，成功且结果为空。未运行单元测试或项目测试套件。

## Task Summary

**项目旧记忆**：删除 [项目数据目录](../../) 中旧版 `memory/` 的索引和十个记忆条目。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 只删除经过核对的文件与空目录，未修改应用代码。 | 删除仅在本地工作树生效。 |
| Stability | A | 删除前后新版项目身份和数据库摘要一致，删除后 CLI 正常查询。 | 未运行项目测试套件，此次只验证记忆查询及文件边界。 |
| Completeness | S | 确认旧项目记忆目录已不存在，Git 差异显示完整的十一份 Markdown 删除。 | 核对范围为当前仓库的旧项目记忆存储。 |

## Result

- T1: 旧记忆目录已不存在，Git 显示十一份 Markdown 删除。删除前后项目身份和 SQLite 摘要一致，删除后仅项目范围的新版 CLI 查询成功。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 明确、可恢复的旧项目记忆清理，实际检查覆盖删除清单与新版入口。
- Snapshot: Git scoped diff SHA-256 5177f3d7db87e3b3b49ba0ae28942f8805b7ba8c88b249e05472e1b6bcfc2972, project identity SHA-256 8d0fc4fcd64d59283c4f3de4508962891f40de405bcae9dd4180d4719d190d1f
- Evidence: 执行日志 001–002，删除范围检查、新旧文件摘要比较、实际 CLI 查询。
- Result clarity: 当前仓库旧版项目记忆目录的索引和全部十个条目已清理。
- Bounded impact: 仅旧 Markdown 存储，当前 CLI 读取独立项目身份和 SQLite。
- Low risk: 十一份文件均可从 Git 恢复，删除前工作区无相关差异。
- Sufficient verification: 核对目录、Git 差异、项目身份和数据库摘要，以及删除后执行的 CLI 查询。
- Task fingerprint: adb8fb3322801ae1a3cdfb36e67f610a9112c763adaef350f042c10bd1788fd2

## Verification

- Passed: 复核旧目录不存在、十一份删除、身份文件在位及范围内 git diff --check 通过。
```

## 范围

```
清理当前仓库的旧版 Markdown 项目记忆目录，涵盖索引及所有条目。删除在本地工作树中进行。新版项目身份、SQLite 数据库、用户级旧记忆和历史任务证据均在范围之外。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当前仓库中的旧版项目记忆文件已全部删除，新版记忆系统及其数据保持可用。"
  }
]
```
