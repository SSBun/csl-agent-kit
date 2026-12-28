---
legacy: true
task_id: fix-memory-scope-collision
reason: historical
source_sha256: 68ef9c824bd7f8c63d6cf84d8f25422ce18080603a2163a40a919ca3f1e7f5e8
---

# 修复记忆作用域路径重合

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-24 14:11)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-memory-scope-collision/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-memory-scope-collision/original.md)

```
# 修复记忆作用域路径重合

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-24 14:11) |
| Artifacts | [Artifacts](../artifacts/fix-memory-scope-collision/) |
| Kind | Task |

## Target
- [x] T1: 路径重合时仅启用用户记忆，项目侧无作用域不匹配告警
- [x] T2: 独立项目记忆保持可用，错误作用域仍报告

## Execution Log

- 修改前从本机家目录调用工作区初始化，复现 `INVALID_SCOPE`。修改后同一入口只返回当前用户作用域。
- 用临时目录验证启动 Hook、路径别名、CLI 路径查询、Dashboard 分组、后台调度及项目索引重建的拦截。独立项目正常加载，错标索引仍触发 `INVALID_SCOPE`。

## Task Summary

集中判断项目记忆是否与用户目录重合。启动、后台维护及目录浏览仅使用可用作用域，显式访问重合作用域时报告 `SCOPE_DISABLED`。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | A | 共享目录解析统一决定作用域，各入口复用同一判断。 | |
| 稳定性 | A | 真实家目录初始化、临时目录 Hook、调度及重建拦截均通过。 | 未重启正在处理批次的共享服务，未运行单元或项目测试。 |
| 完整性 | A | 已验证重合目录、独立目录及独立目录错标三种结果。 | 现有 Pi 进程和共享服务尚未验证重新加载。 |

## Result

- T1: 本机家目录原启动入口只返回用户作用域；临时目录 Hook 只注入用户索引，项目重建被拦截。
- T2: 独立目录 Hook 注入两级索引；错标项目索引仍返回 INVALID_SCOPE。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 单一目录重合判断，所有入口复用。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-memory-scope-collision/evidence/9b9ff692437e7176279d3e7df012f4231addb037a22eebbe4dc8e6c8f27c54c3.json#9b9ff692437e7176279d3e7df012f4231addb037a22eebbe4dc8e6c8f27c54c3
- Evidence: 见任务执行记录及逐项结果。
- Result clarity: 同目录只启用用户作用域，独立目录按原 scope 校验。
- Bounded impact: 仅落在记忆存储解析及其直接调用点。
- Low risk: 新增拦截只收窄重合作用域的访问，无数据转换。
- Sufficient verification: 实际家目录复验及临时目录 Hook、CLI、调度检查通过。
- Task fingerprint: 3811ec27971e5ce188a524454c760513835c8119ed4bf5e171ce3d96ce7b1ef4

## Verification

- Passed: 核对当前差异、JS/TS 语法、Hook 技能检查及实际与临时目录观察。未运行测试套件及重载活动服务。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "路径重合时仅启用用户记忆，项目侧无作用域不匹配告警"
  },
  {
    "id": "t2",
    "description": "独立项目记忆保持可用，错误作用域仍报告"
  }
]
```
