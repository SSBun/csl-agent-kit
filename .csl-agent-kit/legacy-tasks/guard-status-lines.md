---
legacy: true
task_id: guard-status-lines
reason: historical
source_sha256: 1a2f8907b2379f966786d153f4750197553a2ca8c2ee1f072a177688dadf90f6
---

# Guard 聊天状态行与连接提示

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 21:27)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-status-lines/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-status-lines/original.md)

```
# Guard 聊天状态行与连接提示

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 21:27) |
| Artifacts | [Artifacts](../artifacts/guard-status-lines/) |
| Kind | Task |

## Plan

1. 将查看端连接事件与普通系统输出分开，保留未确认回执和投递逻辑。
2. 共用状态徽标与聊天行，核对预览、正式浮窗和隔离连接场景。

## Execution Log

### 001 — 消息路径

首次 attach 失败会触发断线事件和请求异常两次输出。只处理查看端连接通知，提交错误和历史回执保持独立。当前具备离屏渲染和类型检查环境。

### 002 — 呈现与核验

状态行与顶部徽标共用信号。首次查看连接失败只显示启动，连续三次失败显示黄色提示，实例变化导致停止重连时显示红色错误。保留原有重连时间与输入保护。隔离运行正式客户端与会话，核对启动、连接丢失、恢复、未知回执、复查去重、定时、批准、暂停、完成和时间戳。另以模拟连接核对持续失败和代次变化。深浅主题正式 440 组、预览 360 组离屏渲染无尺寸和光标异常。

## Task Summary

**状态消息** [渲染器](../../../pi/lib/guard-messages.ts) 将状态变化显示为彩色图标和短句，宽度允许时右对齐显示时间。普通消息沿用原样式。

**连接提示** [查看端](../../../bin/guards/client.js) 仅对浮窗的连接提示分流。未修改重试、权限、提交和投递行为。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用徽标和现有状态判断 | 连接提示单独记录 |
| 稳定性 | A | 隔离客户端核对首次失败、恢复、持续失败、未知回执 | 未连接真实后台 |
| 完整性 | A | 状态行、时间和窄屏布局已核验 | 宽度不足时隐藏时间 |

## Target
- [x] T1: 状态变化以图标、语义颜色和弱化时间显示，与徽标统一。区分首次启动、重连、恢复与错误，保留普通消息和请求结果未知警告。

## Result

- T1: 隔离查看端与会话显示启动、断线、恢复、持续失败和终止状态行，未确认回执仍显示。正式和预览共用颜色与时间样式。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅改变聊天状态和查看端通知呈现
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-status-lines/evidence/2517d0059ae942be3c34e62e3441dbe01db82c131541799258a9dc43b669059a.json#2517d0059ae942be3c34e62e3441dbe01db82c131541799258a9dc43b669059a
- Evidence: 日志 002
- Result clarity: 图标、文字和时间可直接观察
- Bounded impact: 只对使用连接提示回调的浮窗调整系统通知
- Low risk: 未改变连接重试和投递控制，异常合并局限于只读 attach 请求
- Sufficient verification: 隔离模拟连接和 800 组离屏渲染
- Task fingerprint: 9f5913d4a3437432766a24fe311c92536f42aefc0da91bbf062389a062afe60e

## Verification

- Passed: 严格类型检查、客户端语法与差异检查通过。隔离连接与深浅主题离屏验证通过。未运行项目测试或真实多进程监督。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "状态变化以图标、语义颜色和弱化时间显示，与徽标统一。区分首次启动、重连、恢复与错误，保留普通消息和请求结果未知警告。"
  }
]
```
