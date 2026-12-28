---
legacy: true
task_id: commit-release-and-install-guide
reason: historical
source_sha256: 011d7d5b438f10a80f6301f80807a58f0035b0f9967cd5a2e87a51cd52146cb4
---

# 提交改动并发布可安装版本

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-28 21:49)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/commit-release-and-install-guide/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/commit-release-and-install-guide/original.md)

```
# 提交改动并发布可安装版本

Status: Completed (2026-08-28 21:49)
Kind: Queue

## Scope

- 包含：提交当前全部本地改动，更新并发布 npm 版本，创建并推送对应 Git tag 与 `main`，验证 registry、远端 CI 和用户安装命令。
- 排除：额外创建 GitHub Release；仓库既有发布流程以 npm 包、Git tag 和分支推送为准。

## Target
- [x] T1: 当前工作区的全部本地改动已提交，新版本已通过仓库既有发布渠道发布且可由其他用户安装，并提供经发布状态验证的安装说明。

## Children

1. [提交当前 Context 工作区改动](commit-context-bootstrap-changes.md)
2. [准备 CSL Agent Kit 4.0.0](prepare-csl-agent-kit-4-0-0.md)
3. [发布并验证 CSL Agent Kit 4.0.0](publish-csl-agent-kit-4-0-0.md)

## Plan

1. 完成“提交当前 Context 工作区改动”，固定版本准备前的工作区基线。
2. 完成“准备 CSL Agent Kit 4.0.0”，同步版本与发布说明并通过发布演练。
3. 在正式发布确认后完成“发布并验证 CSL Agent Kit 4.0.0”，推送、发布并验证安装与最终远端 CI。
4. 对全部子结果执行 Queue 集成验收并给出其他用户的安装方式。

## Result

- T1: 三个子任务均完成；origin/main 32359a8 与本地一致且 run 33177019569 成功，v4.0.0 指向 c923dbf，npm latest 为 4.0.0，公开安装验证通过。
- Review gate: Skipped — 用户未要求独立 adversarial review。

## Verification

- Passed: 确认全部子任务 Completed、工作区与 origin/main 同步、最终 CI 成功、tag SHA、npm registry/latest 和 registry 安装入口。
```

## 范围

```
- 包含：提交当前全部本地改动，更新并发布 npm 版本，创建并推送对应 Git tag 与 `main`，验证 registry、远端 CI 和用户安装命令。
- 排除：额外创建 GitHub Release；仓库既有发布流程以 npm 包、Git tag 和分支推送为准。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当前工作区的全部本地改动已提交，新版本已通过仓库既有发布渠道发布且可由其他用户安装，并提供经发布状态验证的安装说明。"
  }
]
```
