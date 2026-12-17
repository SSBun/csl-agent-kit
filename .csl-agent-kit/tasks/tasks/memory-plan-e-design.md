# 修订分层记忆设计：内置谓词优先与按需扩展

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-16 15:28) |
| Artifacts | [Artifacts](../artifacts/memory-plan-e-design/) |
| Kind | Task |

## Target
- [x] T1: 统一正式记忆设计与第21轮后的 E 方案，明确形成、数据、查询、时间与验收边界，更新专题规范并核验，不合并产品。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: 81b620d4faf74dcc58ba1ff7a7de6aa01c0d2305a47111c647f25b1a06e8158e
- Applies: 详细设计与专题规范
- Mode: maintenance

## Topic Adoption

- Evidence: 仅维护设计。v2 细化存储、图语义、检索和验收；旧16项与历史证据保留。现有任务不代为采用，后续产品集成需单独验证。

## Result

- T1: 专题81b620d4绑定详细设计59b7f41f。第4.5至4.8、5.1、6.5、14章覆盖E、形成、身份、时间、查询与验收。16条原需求逐行相同，3段JSON解析及全部本地链接通过，28项关联除派生新鲜度外一致，topic check有效。只改设计，不验证运行时。
- Review gate: Passed — round-03.md 独立复核四文件，未发现阻断项。第二轮任务索引因登记变化，第三轮复核同一设计快照。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨存储、权限、时态、语义的正式规范变更
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-design/evidence/3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1.json#3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1
- Evidence: 第4至6章与第14章和专题新版本，16项逐行核对，专题检查通过
- Task fingerprint: d195c63518b37e49782b7379862a1c6d7fe1ba87d9622a82e57d8a09a8416c79

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/memory-plan-e-design/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-design/evidence/3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1.json#3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1 | incomplete | f52de8c85708ed74fdbaacf7cd25f01feb7ebadfef48383eb94637ffa082e32d |
| 02 | [Round 02](../artifacts/memory-plan-e-design/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-design/evidence/3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1.json#3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1 | no blocking findings | 7c3a381770554f5b4a3915e54978c42e8ccb8c8e34ac5c3bf3b43763f5c2fc57 |
| 03 | [Round 03](../artifacts/memory-plan-e-design/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-design/evidence/3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1.json#3c6f8f9206d0fd4042568cbc9dc45c7a971be581d2e52414966755c40b6b9ac1 | no blocking findings | 621af53b7e57f7ccba5caf9d9ff6cb32f0892843110096b4e2d6631117dc7a0e |

## Verification

- Passed: 4/4 SHA256及快照、JSON、16项原行、专题绑定与本地链接通过，仅设计。
