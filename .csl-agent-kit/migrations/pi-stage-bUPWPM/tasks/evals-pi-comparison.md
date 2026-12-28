# 十例对比纯模型、原生 Pi 与 Pi 加载 CSL

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 20:25) |
| Artifacts | [Artifacts](../artifacts/evals-pi-comparison/) |
| Kind | Task |

## Target
- [x] T1: 相同场景与模型进行三组对照，核验上下文、工具轨迹、正确性、耗时、用量和局限。

## Topic

- Schema: task-topic/v1
- Reference: self:evals-system
- Repository: local
- Revision: 24e4ab08029aa51e9d4a71fbe98063cccc06963844a1a8723e7ac6d456680ec4
- Applies: S1–S5 E3–E8
- Mode: implementation

## Result

- T1: 复用十例纯模型，新增 20 次独立 Pi 会话，三组回答各 10/10。原生和 CSL 上下文组 32/35 次请求，估算 $0.482/$0.954，详见 assessment.md 与 audit.json。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 仅实验和任务证据，未改产品
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/evals-pi-comparison/evidence/93550a1ff3286dcfd6c4f4ee3d16aac85f0fd0d8fe87f4da970b42a2905082e9.json#93550a1ff3286dcfd6c4f4ee3d16aac85f0fd0d8fe87f4da970b42a2905082e9
- Evidence: live.log、usage.json、audit.json 与摘要清单
- Task fingerprint: 9ec3e5fa36d27b8144462299c6ca3a6f9398604e527e2ef17d39fe4dcffaa2de

## Verification

- Passed: 重新核验 20 份会话回答与用量，输入提示配对一致，所有样本文件未改。CSL 为受限只读配置。
