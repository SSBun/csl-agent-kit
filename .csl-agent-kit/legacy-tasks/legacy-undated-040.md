---
legacy: true
task_id: legacy-undated-040
reason: historical
source_sha256: 320129ecf4bb63f3b2f8a9ef2532cc983bf8ca76edec17836e1a2cd4e6319b22
---

# 复核并提交 Codex Plugin Identity

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/legacy-undated-040/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/legacy-undated-040/original.md)

```
# 复核并提交 Codex Plugin Identity

## 计划

- [x] 逐项审查当前 diff 的正确性、迁移兼容性、破坏性操作和测试覆盖。
- [x] 重跑全量检查，更新复核记录并提交全部当前仓库改动。
- [x] 验证提交后工作区 clean；不执行 push。

## 复核

- Code review 无 Critical、Suggestion 或 Nit findings；改动范围与用户确认的 `csl-agent-kit@csl-agent-market` identity 一致。
- 迁移覆盖 clean install、legacy `csl@CSL`/`csl@csl`、重复安装和旧 marketplace 清理；本机已实际迁移并连续安装两次验证幂等。
- `npm run check` 通过 27 项测试；npm pack 包含 79 个文件且关键 manifests/hooks 齐全；manifest identity、hook parity、local Codex identity 与 `git diff --check` 通过。
- 已提交为 `fix: migrate Codex plugin identity`；提交后工作区 clean，本地 `main` 比 `origin/main` 领先 3 个提交，未执行 push。
```

## 计划

```
[
  {
    "id": "s1",
    "description": "逐项审查当前 diff 的正确性、迁移兼容性、破坏性操作和测试覆盖。"
  },
  {
    "id": "s2",
    "description": "重跑全量检查，更新复核记录并提交全部当前仓库改动。"
  },
  {
    "id": "s3",
    "description": "验证提交后工作区 clean；不执行 push。"
  }
]
```
