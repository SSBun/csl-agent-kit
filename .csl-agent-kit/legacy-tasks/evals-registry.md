---
legacy: true
task_id: evals-registry
proposal_id: evals-system
reason: historical
source_sha256: b034caab4811b710a30dec6ddfa52c9199e333479b3e867aa0808e70cb53a151
---

# 统一四类评估套件与版本化契约

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 17:30)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/evals-registry/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/evals-registry/original.md)

```
# 统一四类评估套件与版本化契约

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 17:30) |
| Artifacts | [Artifacts](../artifacts/evals-registry/) |
| Kind | Task |

## Target
- [x] T1: E2 统一发现、校验、契约与盲测输入，保留现有领域评分和数据。

## Topic

- Schema: task-topic/v1
- Reference: self:evals-system
- Repository: local
- Revision: 24e4ab08029aa51e9d4a71fbe98063cccc06963844a1a8723e7ac6d456680ec4
- Applies: S1–S5 E2
- Mode: implementation

## Result

- T1: 四套默认 365 条和 17 条独立留出集通过结构与摘要核验。修正同查询不同上下文键冲突。非效果评测。
- Review gate: Passed — 新审查确认不同检索上下文产生不同键，无阻断项。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 修正跨上下文键冲突并补留出集检查
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/evals-registry/evidence/1a2ff3686015f057e4fd9b45178de6c3add62d0f7c6d8dc95a9ab30cdbe69f6b.json#1a2ff3686015f057e4fd9b45178de6c3add62d0f7c6d8dc95a9ab30cdbe69f6b
- Evidence: T1
- Task fingerprint: a721b6cd6476453d70a641974356bc5ee1268940f0bb93b1f596b26dd9db49a8
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/evals-registry/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/evals-registry/evidence/abea7e3bf6368c98c6c28a81b47124dc05189238690332cce66f3b1bdbe9f0de.json#abea7e3bf6368c98c6c28a81b47124dc05189238690332cce66f3b1bdbe9f0de | no blocking findings | 96966081c02c1f5c2ff68a0c333990d15d86240df5a4b1f1779c56ee4bda33b1 |
| 02 | [Round 02](../artifacts/evals-registry/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/evals-registry/evidence/1a2ff3686015f057e4fd9b45178de6c3add62d0f7c6d8dc95a9ab30cdbe69f6b.json#1a2ff3686015f057e4fd9b45178de6c3add62d0f7c6d8dc95a9ab30cdbe69f6b | no blocking findings | 867eee11bac248fb09841f2b3b3bf78521dcec0d725209123f34e9bf048a78a6 |

## Verification

- Passed: 默认 365 条和留出 17 条复跑一致，validate 9 通过 9 警告。未执行项目测试、模型评测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "E2 统一发现、校验、契约与盲测输入，保留现有领域评分和数据。"
  }
]
```
