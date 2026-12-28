---
legacy: true
task_id: keep-guard-turn-on-overlay-close
reason: historical
source_sha256: f0bf5ef8eb3cf0b14f558db581984ee2ef823e78b54ed107c5fb82f75736c8da
---

# 关闭 Guard 浮窗后继续处理已提交的聊天回合

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 17:14)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/keep-guard-turn-on-overlay-close/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/keep-guard-turn-on-overlay-close/original.md)

```
# 关闭 Guard 浮窗后继续处理已提交的聊天回合

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 17:14) |
| Artifacts | [Artifacts](../artifacts/keep-guard-turn-on-overlay-close/) |
| Kind | Task |

## Target
- [x] T1: 用户在 Pi Guard 浮窗提交消息后，即使在 Guard 理解请求或生成回复时关闭浮窗，已提交的聊天回合仍继续处理。
- [x] T2: 重新打开同一个 Guard 浮窗，可以看到该回合的状态、回复或错误。需要确认的操作仍须明确确认，并核对原有权限、目标状态和防重复限制。
- [x] T3: 关闭浮窗只影响界面。显式停止 Guard 或关闭所属主会话仍按现有规则结束运行。

## Plan

1. 复现浮窗关闭分别发生在意图识别前后时的行为。
2. 将已提交请求和回执留在主会话持有的 Guard 聊天状态，保持界面与请求生命周期独立。
3. 在隔离 Pi 核对原始复现、重开、确认、已排队派发和显式停止。

## Execution Log

### 001 — 复现并定位取消发生在浮窗客户端

按用户要求先调查。隔离 Pi 1.9.0 的真实 `/guard chat` 与本地模型服务复现两条路径。普通消息先进入查看端的 `handleIntent`。此时关闭窗口触发 `detach()`，通过 `conversation.abort()` 取消模型 HTTP 请求。守护进程持续运行，公开快照没有这条输入的收据，重开浮窗也没有这条消息。让意图识别先返回、等守护进程认领输入后，再用相同方式关闭浮窗，后台回合继续运行并保存回复，重开能读取。根因为已提交消息的意图识别生命周期绑定到查看端。实现范围仍待用户对完整修复目标的确认。未操作用户正在使用的 Guard，也未运行项目测试套件。[隔离观察](../artifacts/keep-guard-turn-on-overlay-close/evidence/observations.json)

### 002 — 分离浮窗与已提交工作

用户在定位后确认继续。主 Pi 会话按 Guard 持有聊天状态。浮窗关闭不取消待处理聊天或已经明确确认的排队派发；操作完成并且浮窗关闭时释放连接。关闭前已经显示的操作提案失效，关闭期间新生成的提案重开后显示并走原有确认和目标检查。实测浮窗关闭期间请求交接给 Guard、后台回复与错误可恢复，确认后的排队投递只送达一次，显式停止或结束主会话取消运行。

## Task Summary

**Pi Guard 浮窗** [Pi 扩展与界面](../../../pi/) 将聊天、未完成输入、近期回执和错误绑定到主会话持有的 `GuardChatSession`。浮窗切换只挂接和释放视图。

**Guard 客户端** [Guard 运行时](../../../bin/guards/) 在已提交聊天和已确认排队派发期间继续处理，通过原有连接权限和目标检查处理确认与投递。后台交接后使用 Guard 历史回放并去掉界面重复记录。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 集中维护两种已有的生命周期，保留现有客户端和 TUI 组件。连接仅在显示或已提交工作期间持有。 | 聊天涉及两种回合执行位置，需要合并客户端记录和 Guard 历史。 |
| Stability | A | 同一 Pi 入口复验模型识别、后台生成、真实目标确认、显式停止、退出和已确认派发去重。严格类型与语法检查通过。 | 实测为隔离 Pi 1.9.0 和本地模型夹具，生产会话待重载。 |
| Completeness | S | 三项用户条件均有隔离观察。已显示提案关闭后失效，后台生成的新提案需要重开后确认。 | 对话中本地提案和错误保存在所属 Pi 会话内，主会话退出后使用已存在的后台历史。 |

## Block

- Reason: 当前 Pi 会话没有可调用的独立 Reviewer 调度能力。已核对实现和隔离证据，独立只读审查尚未执行。
- Unblock when: 可用独立新上下文和只读工具访问已核验快照并完成审查。

## Result

- T1: Pi 1.9.0 以 Esc 和 /detach 关闭真实浮窗，分别验证意图模型请求保持、后台接管并完成、已认领回合继续生成。见 evidence/verified.json。
- T2: 重开见等待、正常结果、后台失败和只出现一次的请求正文。关闭期间生成的提案需要明确确认，关闭前已显示提案失效。隔离派发验证在目标真实等待时拦截、已确认排队只交付一次并保留回执。见 evidence/verified.json、dispatch-observations.json 和 ui-observations.json。
- T3: 主会话 /guard stop 和实际 Pi 会话退出均终止等待中的意图请求并确认后台 Guard 进程退出。见 evidence/verified.json。
- Review gate: Required — 需要独立只读审查确认跨浮窗边界。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 跨浮窗关闭与后台连接的生命周期变化涉及确认提案、排队派发、单写入端和显式停止。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/keep-guard-turn-on-overlay-close/evidence/fd278218c2bcc7f6e08147f62d0312b743f3e357a2bc89c837ca49dc09621a8f.json#fd278218c2bcc7f6e08147f62d0312b743f3e357a2bc89c837ca49dc09621a8f
- Evidence: T1–T3 的隔离 Pi 1.9.0 观察，严格 TypeScript、Node 语法和空白差异检查。
- Task fingerprint: 2788e888f7908156f1ebdca8693fb2dfc2090b5d4ec1dd152c89f88adff66668
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户在 Pi Guard 浮窗提交消息后，即使在 Guard 理解请求或生成回复时关闭浮窗，已提交的聊天回合仍继续处理。"
  },
  {
    "id": "t2",
    "description": "重新打开同一个 Guard 浮窗，可以看到该回合的状态、回复或错误。需要确认的操作仍须明确确认，并核对原有权限、目标状态和防重复限制。"
  },
  {
    "id": "t3",
    "description": "关闭浮窗只影响界面。显式停止 Guard 或关闭所属主会话仍按现有规则结束运行。"
  }
]
```
