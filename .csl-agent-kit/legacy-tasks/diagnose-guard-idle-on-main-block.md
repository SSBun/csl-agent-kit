---
legacy: true
task_id: diagnose-guard-idle-on-main-block
reason: historical
source_sha256: 650fb6b86fcecdfea1f435bf1e4b62e85024e36268479d08ebc100a34ca33b4c
---

# 定位主 Agent 阻塞时 Guard 显示 idle 的原因

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-13 09:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/diagnose-guard-idle-on-main-block/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/diagnose-guard-idle-on-main-block/original.md)

```
# 定位主 Agent 阻塞时 Guard 显示 idle 的原因

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-13 09:33) |
| Kind | Task |

## Target
- [x] T1: 依据截图、运行记录及代码说明 idle 的来源、何时应进入 need_attention，以及该会话实际走到的分支

## Scope

只读排查截图对应的 Guard、主会话和任务记录，说明状态来源及两者之间的信号路径。

## Plan

1. 以目标和画面事件定位 Guard，核对主会话收尾、Worker 停止及任务阻塞时间。
2. 追踪 Guard 的状态映射及监督事件入口，以隔离的状态回放验证关键分支。

## Execution Log

### 001 — 核对截图对应的实际状态

以 Goal 和 19:22:19、19:49:38、19:49:46 的事件锁定 Guard `cdfb9c69abc4641e717b`。19:49:46 发出的第二条指令由主会话接收，21:32:16 的回合记录是 `aborted`，与投递结算时间一致。桥接把中止当作用户暂停，走暂停分支。Worker 12 月 13 日 00:10:48 保存 `phase=stopped`、`enabled=false`、`error=null` 和 `lastAction=Main session quit`。主任务 04:44 写入账号级阻塞，04:47:20 主 Agent 正常结束并报告该阻塞。Guard 快照为 `idle/stopped`，无 `execution.blocked`、在途评估或后续唤醒记录。截图时间为 09:30。

### 002 — 核对状态来源和分支

主会话退出会让 Worker 清洁停止。重新打开主会话会建立桥接所有者，未显式恢复的 Guard 不随之前的任务继续；Guard 只对当前所有者的监督事件派发评估。目标的 Task 引用只提供 ID，任务文件的 `Blocked` 并未进入 Guard 状态映射。Guard 正在监督且 Worker 写入了阻塞判断时，快照显示 `need_attention`。运行错误也能进入此状态。使用实际 GuardCore 隔离回放记录的 Worker 和快照，清洁停止显示 `idle`，启用但没有 Guard 阻塞判断时显示 `monitoring`，启用且有阻塞判断时显示 `need_attention`。

## Task Summary

本次交付状态诊断，未修改组件源码或实际 Guard 状态。

## Self Assessment

| 维度 | 评级 | 依据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 用目标及匹配时间定位原 Guard，沿状态投影和事件路由直接核查。 | 未发现影响结论的限制。 |
| 稳定性 | A | 实际状态、历史事件、任务记录与同一 GuardCore 的只读回放一致。 | 未启动现场 Worker 或重新执行任务，避免改变实际会话。 |
| 完整性 | S | 已核对截图状态来源、主会话中止与退出、业务阻塞、状态进入条件及证据。 | 未发现缺失的交付项。 |

## Result

- T1: 已匹配 Guard 的三条截图时间及目标。Worker 00:10 记录 Main session quit，phase=stopped、enabled=false、error=null；任务 04:44 记录业务阻塞，主 Agent 04:47 正常汇报。Guard 没有收到有效评估事件，execution.blocked 为空，状态落到 idle。实际 GuardCore 回放区分 idle、monitoring、need_attention；任务文件 Blocked 不进入该状态投影。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 只读诊断，无请求交付的源码或 Guard 状态变化。
- Snapshot: fa0e15d 的 GuardCore、TargetBridge、Worker、Pi 入口和浮窗；Guard cdfb9c69abc4641e717b 的快照 revision 22、Worker 停止记录及目标会话回执
- Evidence: 本任务记录的 Execution Log 001–002，观察自 Guard 快照及 state、目标会话和任务记录，并用 GuardCore 隔离回放。
- Task fingerprint: 47776114712005e1ccaa50486b45f8d12bcbf532ca105f5abfb883579c398714

## Verification

- Passed: 复核截图事件、业务阻塞时间、Worker 状态、生命周期和代码行；实际 GuardCore 回放通过。当前相关代码无工作区差异。
```

## 范围

```
只读排查截图对应的 Guard、主会话和任务记录，说明状态来源及两者之间的信号路径。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "依据截图、运行记录及代码说明 idle 的来源、何时应进入 need_attention，以及该会话实际走到的分支"
  }
]
```
