---
legacy: true
task_id: prepare-csl-agent-kit-4-0-0
reason: historical
source_sha256: efd2771402a0c452da8264e0cc7f1706f02d7525c5bddb77166db62b5d236c4d
---

# 准备 CSL Agent Kit 4.0.0

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-28 20:59)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/prepare-csl-agent-kit-4-0-0/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/prepare-csl-agent-kit-4-0-0/original.md)

```
# 准备 CSL Agent Kit 4.0.0

Status: Completed (2026-08-28 20:59)
Kind: Task
Parent: commit-release-and-install-guide

## Scope

- 包含：npm package source of truth、lockfile、CHANGELOG、包内容演练和发布前验证。
- 排除：独立版本仍为 `2.0.0` 的宿主 plugin manifests，以及正式 tag、push 与 npm publish。

## Target
- [x] T1: 版本 source of truth、lockfile 与 changelog 一致更新为 4.0.0，发布说明覆盖自 3.2.0 起的用户可见及破坏性变更，npm 包演练与允许的发布前校验通过。

## Plan

1. 用 npm 同步 `package.json` 与 lockfile 到 `4.0.0`，保持 plugin manifest 的独立版本不变。
2. 将 `[Unreleased]` 的现有条目与自 `v3.2.0` 起的用户可见变化整理为 `4.0.0` 发布说明和 breaking changes。
3. 执行允许的语法、结构、包内容与 publish dry-run 校验，确认目标版本未占用和 npm 登录态。
4. 创建发布准备 commit，并整理正式 tag、push 与 npm publish 的最终确认摘要。

## Result

- T1: Commit 5785c32 将 package 与 lockfile 同步为 4.0.0，并新增完整 CHANGELOG 发布说明；npm pack/publish dry-run、tarball 安装、CLI、registry/login 与全 Skill quality gate 均通过。
- Review gate: Skipped — 用户未要求独立 adversarial review。

## Verification

- Passed: 4.0.0 未被占用；npm 用户 ssubun；161 个发布文件、无 tasks/reports/output/deprecated；all-skill gate 0 failure，未运行本地单元测试。
```

## 范围

```
- 包含：npm package source of truth、lockfile、CHANGELOG、包内容演练和发布前验证。
- 排除：独立版本仍为 `2.0.0` 的宿主 plugin manifests，以及正式 tag、push 与 npm publish。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "版本 source of truth、lockfile 与 changelog 一致更新为 4.0.0，发布说明覆盖自 3.2.0 起的用户可见及破坏性变更，npm 包演练与允许的发布前校验通过。"
  }
]
```
