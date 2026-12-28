---
legacy: true
task_id: review-guard-inner-commands
reason: historical
source_sha256: 834a9afa320a059df71cd2bf4db5ad77acf71bcbead74fc6a4561afb9a3c57b6
---

# 盘点 Guard 会话内命令及可合并入口

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 11:28)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/review-guard-inner-commands/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/review-guard-inner-commands/original.md)

```
# 盘点 Guard 会话内命令及可合并入口

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 11:28) |
| Kind | Task |

## Target
- [x] T1: 列出当前 Guard 会话内命令、别名及适用窗口，给出合并、隐藏和移除建议，并说明应保留的行为差异。

## Execution Log

### 001 — 源码命令清单与建议

Pi 浮窗补全列出 18 个斜杠命令。`/model` 由 Pi 浮窗直接处理，其余通过 Guard 查看端，后者另外接受 `/guard back` 和 `/guard detach`。已创建 Guard 的 Rex 查看端共享查看逻辑。旧版 Rex 部署窗口另有 `/help`、`/setup`、`/status`、`/configure`、`/start`、`/back`、`/guard back`、`/detach`，配置问答支持 `/cancel`。

建议用统一的监督主按钮替代重复显示的 `/start`、`/resume` 和 `/pause`，显式新一轮仍有自己的语义。投递核对集中到 `/deliveries`，批量忽略替代 `/clean` 的入口，保留单条核对。设置集中到一个入口。Pi 内返回和断开合并为关闭浮窗，Rex 保留不同的导航语义。`/restart` 与 `/stop` 放入更多操作。原样派发和检查保留独立操作，取消仅在有未发送请求时出现。

## Task Summary

本次交付命令盘点及简化建议，未改动产品代码。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 直接比较浮窗补全、查看端处理与旧部署入口。 | 仅讨论会话内公开命令。 |
| 稳定性 | S | 逐一核对真实处理分支，区分 Pi 和 Rex 语义。 | 当前源码的静态核对，未操作实际会话。 |
| 完整性 | S | 覆盖 18 个命令、2 个别名、旧版预部署入口及行为合并建议。 | 建议待用户选择，尚未实施。 |

## Result

- T1: 对照 Pi 浮窗补全、查看端分支与 Rex 预部署入口确认 18 个命令、两个兼容别名和各自语义；给出监督控制、设置、投递、导航及进程管理的合并或隐藏建议。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 命令盘点与建议，产品源码只读。
- Snapshot: sha256:ad745b2941610b932cc01e5d43af74713d12271bbfe73461899656db4c35d9f3/eff623c158ea7d7e56a55c0ba77b87635f895e560a3d90bbce8800cce27a58da/22e846a3d2a5e097f0dc93f1369fe998763eeed926b73a199923869a817e971d
- Evidence: Pi Guard 浮窗补全数量检查、查看端和 Rex 部署端静态追踪。
- Task fingerprint: d3e0be9f6673c7227cfd869aab32c9293238fc4b4487a083a593c2b7ced677c7

## Verification

- Passed: 核对命令数、别名、Rex 差异及各合并建议，未运行项目测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "列出当前 Guard 会话内命令、别名及适用窗口，给出合并、隐藏和移除建议，并说明应保留的行为差异。"
  }
]
```
