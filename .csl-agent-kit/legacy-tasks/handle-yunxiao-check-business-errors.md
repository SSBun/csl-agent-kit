---
legacy: true
task_id: handle-yunxiao-check-business-errors
reason: historical
source_sha256: 1f3c85bc51adb920a33dd7a60573a5aa842e914a9ff80071da88bc8161f30a38
---

# 处理云效检查同步业务错误

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-27 13:40)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/handle-yunxiao-check-business-errors/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/handle-yunxiao-check-business-errors/original.md)

```
# 处理云效检查同步业务错误

Status: Completed (2026-08-27 13:40)
Kind: Task

## Scope

- 只修复已创建 MR 的自测与 QA 同步响应校验；不执行真实 Git push、MR 创建或云效写请求。

## Target
- [x] T1: 云效 MR 自测和 QA 同步在 HTTP 成功但业务码失败时不会静默成功，并保留正常成功响应行为。

## Plan

1. 以隔离响应复现 HTTP 成功但业务码失败仍返回成功的问题。
2. 在两个检查同步操作的共享响应边界拒绝业务失败。
3. 以隔离 mock、语法和 Skill 门禁验证失败与成功路径。

## Result

- T1: 隔离 HTTP mock 观察到 code=42001/42002 分别产生自测/QA 同步警告，code=0 与无业务码的既有成功响应均保持无警告。
- Review gate: Skipped — 用户未要求独立 adversarial review；已完成本地对抗性自审。

## Verification

- Passed: node --check、集成 syncChecks mock smoke、git diff --check、local quality gate validate、resource boundary 与 Context validate 均通过；按当前规则未运行单元测试或项目测试套件。
```

## 范围

```
- 只修复已创建 MR 的自测与 QA 同步响应校验；不执行真实 Git push、MR 创建或云效写请求。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "云效 MR 自测和 QA 同步在 HTTP 成功但业务码失败时不会静默成功，并保留正常成功响应行为。"
  }
]
```
