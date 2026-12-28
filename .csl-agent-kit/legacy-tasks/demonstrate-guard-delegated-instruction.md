---
legacy: true
task_id: demonstrate-guard-delegated-instruction
reason: historical
source_sha256: b2ba255480485fa4b97c1d3e5e669c366b6690f5928375e94effeea56b127112
---

# 在隔离 Pi 主会话演示 Guard 直接下达任务指令

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 18:18)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/demonstrate-guard-delegated-instruction/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/demonstrate-guard-delegated-instruction/original.md)

```
# 在隔离 Pi 主会话演示 Guard 直接下达任务指令

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 18:18) |
| Artifacts | [Artifacts](../artifacts/demonstrate-guard-delegated-instruction/) |
| Kind | Task |

## Target
- [x] T1: 用模拟 Guard 指令演示带来源的直接任务派发，并核对隔离 Pi 主会话接收消息和实际产生本地执行证据。

## Scope

优化前通过一次隔离模拟核对用户想要的交互，使用本地样例任务和模型夹具。交付为对话中的指令样例及实际传输、执行观察。

## Execution Log

### 001 — 演示直接派发

使用 Pi 1.9.0 的 `sendUserMessage` follow-up 入口注入一条带 Guard 和唤醒标识的任务指令。模型端实收 `user` 消息。确定性本地模型夹具请求调用 Pi 的 `write`，运行时确实创建了临时回执文件并产生完成回复。此观察覆盖消息角色和执行链路。生产 Guard 与工作会话未参与，项目测试套件未运行。[隔离观察](../artifacts/demonstrate-guard-delegated-instruction/evidence/observations.json)

## Task Summary

交付为 Guard 指令模拟及隔离执行观察，生产实现未修改。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 模拟直接使用 Pi 现有 follow-up 入口。 | 只演示一个本地任务。 |
| Stability | A | 核对模型收到的消息角色、工具调用、文件内容和回复。 | 本地模型按夹具规则回包，真实模型的判断未参与。 |
| Completeness | S | 给出带来源的命令样例及执行链路的结果。 | 覆盖用户要求的优化前模拟。 |

## Result

- T1: 隔离 Pi 1.9.0 通过 Guard 使用的 follow-up 入口送达 user 消息。本地模型夹具要求执行 write，Pi 生成临时回执文件并返回完成回复。见 evidence/observations.json。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 交付为优化前对话演示和观察，生产代码无改动。
- Snapshot: 隔离 SDK 示范，见 evidence/observations.json
- Evidence: 核对进入模型的消息角色、写入内容和会话回复。
- Task fingerprint: 12d480f02b41a8c7cf2a1a66f422e7537d0f79f4a0b4dda0a709afa7567387da

## Verification

- Passed: 观察 JSON 与模型实际请求、临时回执读回及会话结果一致。
```

## 范围

```
优化前通过一次隔离模拟核对用户想要的交互，使用本地样例任务和模型夹具。交付为对话中的指令样例及实际传输、执行观察。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用模拟 Guard 指令演示带来源的直接任务派发，并核对隔离 Pi 主会话接收消息和实际产生本地执行证据。"
  }
]
```
