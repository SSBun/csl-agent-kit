---
legacy: true
task_id: improve-guard-verification-scheduling
reason: historical
source_sha256: 3a125cebbfa62ba0f4d24a56179d8a49765c17d8bb151c4764d5929088ecd692
---

# 改进 Guard 目标验证、生命周期与调度并修复三项监督问题

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-14 16:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/improve-guard-verification-scheduling/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/improve-guard-verification-scheduling/original.md)

```
# 改进 Guard 目标验证、生命周期与调度并修复三项监督问题

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-14 16:33) |
| Artifacts | [Artifacts](../artifacts/improve-guard-verification-scheduling/) |
| Kind | Task |

## Plan

1. 贯通累计报告与逐项证据，隔离批次和监督范围。
2. 集中生命周期转换，独立维护定时和退避期限，区分临时阻塞与人工等待。
3. 按用户要求执行非独立自审，登记实际模式并核对快照。

## Execution Log

### 001 — 核对调用链

已确认评估输入遗漏报告、阻塞退出监控、混合触发器无下次唤醒。保留现有授权和未知投递限制。

### 002 — 实现与自查

已接通逐项引用、累计报告、进程与投递转换、监督退避和定时唤醒。主会话进度工具回执从证据中排除。加入四组回归用例，按项目要求未运行。八个文件的快照为 571061225fa37000c94e8d6466bbe3c4c2068b055f331da47cf4a11f3d15c13d。语法检查、模块加载和差异空白检查通过。与 fa0e15d 对比，生产入口及其依赖的 TypeScript 诊断均为 73 条，无新增。当前工具无独立只读子代理，尚未复核。

### 003 — 自审与修复

用户允许自审。复核发现批次评估中途暂停会清空唤醒期限，评估中改期还可能使用原定时决定。已修复两条路径并新增两组用例。快照 e195ba73 的八个文件已核对，语法、加载和差异检查通过，类型诊断与原有 73 条一致。未运行测试，未启动独立审查代理。

## Task Summary

**Guard 运行时** [监督组件](../../../bin/guards/) 按条件保存证据，隔离累计自报与引用，集中处理生命周期事件，区分临时阻塞和人工等待，独立维护定时与退避期限。

**Pi 接入** [扩展](../../../pi/extensions/) 标记进度回执，避免将记录成功视为验收依据。

**回归覆盖** [测试](../../../tests/) 新增六组 Guard 用例并注册到 Pi 入口。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用快照、回执和现有调度解析，无新增依赖 | 保留兼容状态字段，仍需维护映射 |
| 稳定性 | B | 静态追踪授权与投递保护，未新增类型诊断 | 未实跑多进程恢复与混合调度，时序风险待复核 |
| 完整性 | B | 六项要求已有对应代码，六组用例接入 | 尚无独立复核和运行时验收证据 |

## Target
- [x] T1: Guard 按条件验证目标、以显式状态机管理生命周期、按事件和进展自适应调度，修复临时阻塞恢复、累计进度传递和混合触发器唤醒，保持授权和投递保护。

## Result

- T1: 快照 e195ba73 已静态核对验收引用、报告与回执分离、生命周期、阻塞与调度路径，修正暂停和改期边界。语法和加载通过，类型诊断无新增，未运行测试。
- Review gate: Required — 用户允许非独立自审，保留审查模式。
## Block

- Reason: 自审已完成并登记。task-reports.js 第 131 行要求独立子代理报告，当前环境无法启动独立只读子代理，无法以自审报告关闭任务。
- Unblock when: 可运行独立只读复核并登记当前快照报告，或任务运行时正式支持以用户授权的自审完成此关卡。

## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Stale
- Reason: 跨进程状态、投递授权和时序相互影响。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/improve-guard-verification-scheduling/evidence/e195ba734aea3d5166ad6c449dda368e67f05b3e8cd6c9060eedb2110a4b4b7c.json#e195ba734aea3d5166ad6c449dda368e67f05b3e8cd6c9060eedb2110a4b4b7c
- Evidence: 任务日志 003 和八文件快照
- Task fingerprint: fe7333ab9525eee2b5ddb50b0f3448d7bc69e6fef736a41f9d8d71f95bedff89
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/improve-guard-verification-scheduling/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/improve-guard-verification-scheduling/evidence/e195ba734aea3d5166ad6c449dda368e67f05b3e8cd6c9060eedb2110a4b4b7c.json#e195ba734aea3d5166ad6c449dda368e67f05b3e8cd6c9060eedb2110a4b4b7c | no blocking findings | 50b47a19bb3aa1c49c3f6d39302114058b8d6f35178d8669a77b7e184f946dfd |
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Guard 按条件验证目标、以显式状态机管理生命周期、按事件和进展自适应调度，修复临时阻塞恢复、累计进度传递和混合触发器唤醒，保持授权和投递保护。"
  }
]
```
