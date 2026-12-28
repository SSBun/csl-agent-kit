---
legacy: true
task_id: evals-live-pilot
proposal_id: evals-system
reason: historical
source_sha256: 615f8ef4584cca728fbef4f5fde99d3cc6b917c59fb08a9255ee07d0f09a077f
---

# 验证 V1 回归和 V2 十例真实模型采集

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 19:35)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/evals-live-pilot/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/evals-live-pilot/original.md)

```
# 验证 V1 回归和 V2 十例真实模型采集

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 19:35) |
| Artifacts | [Artifacts](../artifacts/evals-live-pilot/) |
| Kind | Task |

## Target
- [x] T1: 验证 BUG-001 单测与边界，真实模型十例内核验盲请求、评分、用量、耗时和恢复。

## Topic

- Schema: task-topic/v1
- Reference: self:evals-system
- Repository: local
- Revision: 24e4ab08029aa51e9d4a71fbe98063cccc06963844a1a8723e7ac6d456680ec4
- Applies: S1–S5 E3–E8
- Mode: implementation

## Result

- T1: V1 单测 11/11 和边界 15/15。V2 真实模型十条独立 JSON 采集，逐条回答级判读符合初始预期，部分恢复缺六条。详见 assessment.md 和 usage.json。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 测试与验证，无产品修改
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/evals-live-pilot/evidence/a00626238df66a51bd6c67e6eedbf87ef775685adbb1d4b049a9182ca6ceb936.json#a00626238df66a51bd6c67e6eedbf87ef775685adbb1d4b049a9182ca6ceb936
- Evidence: unit.log、probe.log、runner.log、usage.json、assessment.md 和校验清单
- Task fingerprint: 8bcd515979f913e346a8c83558c2e78d7bb4d061efbb4c93a6d65718b10c0bf0

## Verification

- Passed: 核对请求、原始输出及代码摘要，十个唯一请求，零工具，未重放或进行生产宿主评测。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "验证 BUG-001 单测与边界，真实模型十例内核验盲请求、评分、用量、耗时和恢复。"
  }
]
```
