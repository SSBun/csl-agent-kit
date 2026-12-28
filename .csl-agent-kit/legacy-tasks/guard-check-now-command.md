---
legacy: true
task_id: guard-check-now-command
reason: historical
source_sha256: 9f71f2103c7d254b6e322770941dfdff37e3d88c812d88f564b4902b58d5164a
---

# 新增 Guard 立即监督命令

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-09 20:21)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/guard-check-now-command/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/guard-check-now-command/original.md)

```
# 新增 Guard 立即监督命令

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-09 20:21) |
| Artifacts | [Artifacts](../artifacts/guard-check-now-command/) |
| Kind | Task |

## Target
- [x] T1: 用户可在 Guard 会话中执行 /check，跳过计划等待并立即请求一轮监督；命令提供补全和文档说明，保留既有检查计划及监督保护。

## Scope

仅增加已创建 Guard 会话的 `/check` 命令、浮窗补全及命令说明。监督必须已开启；不恢复暂停、停止或完成的监督，不改变检查计划、业务授权和投递保护。本任务不承担同一工作区此前 `/resume` 及其他 Guard 任务的改动或未完成审查。

## Plan

1. 沿用查看端的浮窗退出回调，将立即检查交给现有 Guard 串行监督队列。
2. 核对身份、启用状态、目标状态、重复排队和计时器路径，完成语法及转译检查。
3. 保存本任务增量和当前内容身份，按实际风险完成最终核验。

## Decisions

用户已明确接受展示的完整目标。使用 `/check` 表示请求当前既有监督立即检查；回执只表示请求已提交，不表示检查完成。Pi 浮窗先关闭再提交，Rex 直接提交。Guard 忙碌时排队，同类待执行请求按现有 Map 合并；暂停、停止或完成时沿用既有队列清理行为。

## Execution Log

### 001 — 入口与实现

沿 GuardChat → client.submit → performTargetAction → daemon.handle(check) → enqueue(manual_check) → drain 追踪实际链路。新增命令不经过模型解析，不依赖 timer hook。daemon 要求当前可写查看端、监督已启用及 SDK 会话已初始化；读取目标后再次核对 writer、epoch、stopping 和 enabled。目标不是 idle 或存在未知投递时拒绝。已加入补全、终端帮助、提交反馈及文档命令表。

### 002 — 检查结果与范围

client.js 与 daemon.js 的 `node --check` 通过；guard-chat.ts 经 TypeScript transpileModule 转译无诊断；`git diff --check` 通过。本任务前置工作区快照位于临时目录，用其生成[本任务增量](../artifacts/guard-check-now-command/evidence/implementation.patch)，明确区分已有修改。静态检查确认 check 不调用 arm、schedule、resume、activate 或进展重置；enqueue 使用现有 reason Map，drain 的 busy 门和 finally 重入保持单轮执行，执行前再次检查目标及未知投递。浮窗 action 保存连接至请求结束后才 release。未运行单元测试、项目测试套件、真实模型调用或真实 Pi 浮窗交互；转译不是完整类型检查，静态证据不等同于实际运行观测。

## Task Summary

**Guard 查看端与运行时**（[bin/guards](../../../bin/guards/)）：新增精确匹配的 `/check` 输入，使用已有浮窗退出回调及 IPC 请求；daemon 在现有启用和目标保护内将手动检查加入既有监督队列，响应区分立即请求与等待当前轮次，不修改计划。

**Pi Guard 浮窗与说明**（[pi](../../../pi/)）：增加 `/check` 补全及可写过滤，在命令表和定时章节说明立即请求、串行排队、合并、取消及保护条件。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 复用 performTargetAction、IPC、enqueue 和 drain；没有新增调度器、状态字段或依赖。 | 未修改现有队列优先级，人工对话仍优先。 |
| Stability | A | 语法、转译和差异检查通过；当前增量逐分支核对 writer、epoch、enabled、目标状态及 queue busy 门，未改变投递授权和 timer。 | 没有真实模型和 GUI 运行证据，不能保证各终端的实际展示；变更限于命令适配与现有队列入口。 |
| Completeness | A | 已交付请求入口、立即入队、原计划保留、串行执行、补全、反馈和文档，证据见日志 002 与本任务增量。 | 不包含真实会话交互演示或热加载；已运行的旧 daemon 仍需加载新源码。 |

## Result

- T1: 当前增量经入口至消费路径逐分支检查：/check 在浮窗关闭后向 daemon 提交精确请求；当前 writer、enabled、epoch、初始化、目标 idle 与未知投递检查后调用 enqueue(manual_check)，由既有 drain 串行消费。补全、反馈、命令表已加入，未调用计划或恢复操作。JavaScript 语法、TypeScript 转译与 diff 格式检查通过；未做真实模型或 GUI 运行验证。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 在现有 Guard 监督机制上新增受既有保护的显式命令适配，不改变投递权限、调度状态或持久数据结构。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/guard-check-now-command/evidence/6242f946e81136d468f9c84e419bd3054cbcd148edb947618d5c2aa2eab04ca2.json#6242f946e81136d468f9c84e419bd3054cbcd148edb947618d5c2aa2eab04ca2
- Evidence: Execution Log 001-002 与 evidence/implementation.patch；node --check 两文件通过，transpileModule 无诊断，git diff --check 通过。
- Result clarity: 用户已确认 /check 仅跳过计划等待、不恢复监督，保留计划和单轮执行；文档与实际分支一致。
- Bounded impact: 四个交付文件的本任务增量明确；新增精确命令与 daemon 分支，复用既有浮窗退出、请求、Map 合并和 busy 串行消费，不依赖此前 resume 的改动。
- Low risk: 仅当前可写查看端可请求已启用的既有监督；目标忙碌、等待、停止、关闭和未知投递仍阻止检查，自动提示仍经过原状态及授权检查；无新增写入、依赖或权限。
- Sufficient verification: 直接比较已保存增量并追踪调用和队列消费，确认没有 arm/schedule/resume 或计数重置调用；语法、转译、差异检查通过。真实 GUI 和模型交互未执行，未以此声称实际已加载运行。
- Task fingerprint: 0b54daa3123544f1b88ea2a08ddc496e0961a4ad2344ccf8598343e3bce77d9a

## Verification

- Passed: 最终两个 JavaScript 语法及 diff 格式检查通过，TypeScript 转译文件与已检查内容一致，check-evidence 当前快照匹配；未运行测试套件或真实模型，未修改现有运行会话。
```

## 范围

```
仅增加已创建 Guard 会话的 `/check` 命令、浮窗补全及命令说明。监督必须已开启；不恢复暂停、停止或完成的监督，不改变检查计划、业务授权和投递保护。本任务不承担同一工作区此前 `/resume` 及其他 Guard 任务的改动或未完成审查。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在 Guard 会话中执行 /check，跳过计划等待并立即请求一轮监督；命令提供补全和文档说明，保留既有检查计划及监督保护。"
  }
]
```
