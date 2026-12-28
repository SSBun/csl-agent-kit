---
legacy: true
task_id: reuse-completed-guard-for-new-supervision
reason: historical
source_sha256: d130102b680d9a9f65fd91760b72732823c7ecbf91eff654e79519795e7f5176
---

# 在已完成的 Guard 会话里配置并启动新监督

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 16:34)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/reuse-completed-guard-for-new-supervision/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/reuse-completed-guard-for-new-supervision/original.md)

```
# 在已完成的 Guard 会话里配置并启动新监督

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 16:34) |
| Artifacts | [Artifacts](../artifacts/reuse-completed-guard-for-new-supervision/) |
| Kind | Task |

## Target
- [x] T1: 用户可以在已完成 Guard 的原聊天中说明新的监督目标、职责与完成条件，Guard 保存并回报实际配置。
- [x] T2: 用户在同一聊天明确要求重新开始监督时，Guard 用新配置开始一次独立监督，旧轮次的进展和完成结论不计入新任务。
- [x] T3: 继续使用原 Guard、目标会话和聊天记录；普通聊天或修改配置不自动开启监督，目标等待、停止和未确认投递保护仍有效。

## Scope

修改现有 Pi 与 Rex Guard 聊天入口共用的运行时。使用隔离会话验证。当前工作会话、业务 Guard 和远端分支不属于本任务的操作对象。

## Plan

1. 接通已完成会话的配置与显式启动。使用目标桥检查保留的等待、停止和投递限制。
2. 用隔离 Pi 观察同一会话中的配置、启动、证据取用、兼容性和状态恢复。
3. 保存验证证据，完成独立审查与最终核验。

## Decisions

用户回复 `yes`，确认原聊天可以保存新配置并显式开启下一轮，沿用同一个 Guard、目标会话和聊天历史。保留用户没有修改的配置，沿用现有的定时器和事件入口。重启已完成 Guard 的执行进程会保留完成状态。用户可以在加载新版本后，回到原聊天配置和启动下一轮。

## Execution Log

### 001 — 接通已完成会话

查看 Guard 配置、客户端命令、浮窗释放等待和目标桥的投递检查。已完成会话提供相同的配置查询和编辑入口。开始新一轮前检查目标状态，保留原聊天的记录，并从新轮次的启动时间计算自动监督证据。

### 002 — 隔离验证

Pi 1.8.0 的合成会话完成旧轮次、重启 Guard 进程、保存新任务，从原聊天打开下一轮，并收到本轮目标结果后完成。另观察真实的 Pi 等待状态与用户中止，以及真实投递的待定和未知状态。首次配置、补全和手动派发回归通过。没有执行项目测试套件或操作业务 Guard。

## Task Summary

**Guard 运行时** [bin/guards](../../../bin/guards) 让已完成的会话保存新配置并显式开启下一轮。目标桥维持真实等待、停止和投递约束，只返回本轮的自动监督证据。

**Pi Guard 界面** [pi](../../../pi) 在原聊天提供新轮次提示和 `/start` 补全，先释放聊天浮窗自身的等待再发出启动请求。指南补充完整操作路径。

**Guard 技能说明** [agent-guard](../../../skills/meta/agent-guard) 说明已完成 Guard 的配置入口、重新启动监督和进程重启时的状态。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 复用原 Guard 会话、配置工具、投递账本和浮窗退出后的动作路径。 | 未改造各类 Guard 首次部署入口。 |
| Stability | A | [隔离观察](../artifacts/reuse-completed-guard-for-new-supervision/evidence/pi-observations.json) 覆盖只读、真实等待、中止、未结和未知投递、首次配置与手动派发。 | 本地合成模型验证了调用链。真实模型对多轮自然语言配置的理解没有实测。 |
| Completeness | A | 在同一个实际 Pi Guard 聊天验证保存、启动和完成，进程重启与聊天保存也得到观测。 | 未在已运行的业务 Guard 加载此版本。 |

## Result

- T1: 隔离 Pi 1.8.0 经完整 JSON 创建 Guard，完成首轮后在原浮窗用普通话交代新目标、职责与完成条件，观察模型调用配置工具、实际磁盘配置及回复。只修改配置时监督和定时器保持关闭。证据见 pi-observations.json。
- T2: 隔离 Pi 的 /start 补全只填草稿，显式提交并收起浮窗后启动，进展计数归零。旧结果、历史与回执不进入自动工具结果，提前报告完成被拒。目标随后产生新结果，Guard 报告完成。
- T3: 核对原 Guard、目标、SDK 会话与会话文件，进程重启保留完成状态。只读、Pi 的实际等待、用户中止、未结和未知投递均拒绝开启新一轮。普通问句不启动。首次启动和手动派发回归通过。
- Review gate: Passed — 独立第 01 轮未发现需整改的问题，已核对审查快照、实际差异与报告字节。复跑首次配置、补全和派发探针，结果与锁定证据一致。真实业务模型和项目测试套件未运行。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 涉及已完成监督的重新启用、目标桥的等待及投递保护、同一会话中轮次证据的正确归属，以及既有进程重新加载时的状态。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/reuse-completed-guard-for-new-supervision/evidence/28aa450b8a538d29c6a584a07e010eec134a6e0c545485eefa80de204e0f4a25.json#28aa450b8a538d29c6a584a07e010eec134a6e0c545485eefa80de204e0f4a25
- Evidence: T1 至 T3 运行观察与隔离模型的局限见任务记录和 pi-observations.json。
- Task fingerprint: 946a933286bea7bedabda048a70af0115505bcba77beab36e6d9e91ec1401d06

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/reuse-completed-guard-for-new-supervision/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/reuse-completed-guard-for-new-supervision/evidence/28aa450b8a538d29c6a584a07e010eec134a6e0c545485eefa80de204e0f4a25.json#28aa450b8a538d29c6a584a07e010eec134a6e0c545485eefa80de204e0f4a25 | no blocking findings | e353648fd97c7368a7b0f37c9fe7592e2456c6680cbc9aee24c24cbc37cc72b6 |

## Verification

- Passed: 隔离 Pi 1.8.0 验证 T1–T3：当前聊天配置保存、同一 Guard 显式启动、旧结果隔离与新结果后完成，以及等待、中止、未结和未知投递拦截。最后复核审查快照和报告、Node 语法、严格 TS 类型、skill-quality、Git 差异空白以及首次配置和派发回归。
```

## 范围

```
修改现有 Pi 与 Rex Guard 聊天入口共用的运行时。使用隔离会话验证。当前工作会话、业务 Guard 和远端分支不属于本任务的操作对象。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可以在已完成 Guard 的原聊天中说明新的监督目标、职责与完成条件，Guard 保存并回报实际配置。"
  },
  {
    "id": "t2",
    "description": "用户在同一聊天明确要求重新开始监督时，Guard 用新配置开始一次独立监督，旧轮次的进展和完成结论不计入新任务。"
  },
  {
    "id": "t3",
    "description": "继续使用原 Guard、目标会话和聊天记录；普通聊天或修改配置不自动开启监督，目标等待、停止和未确认投递保护仍有效。"
  }
]
```
