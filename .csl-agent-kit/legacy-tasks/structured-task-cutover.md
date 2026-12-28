---
legacy: true
task_id: structured-task-cutover
reason: historical
source_sha256: 85dcd9d9fd73eb9dbb2a32866ae37ece8edfad128e3773c19690cbd1cc92167f
---

# 结构化任务系统与 Pi 全链路切换

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 21:47)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/structured-task-cutover/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/structured-task-cutover/original.md)

```
# 结构化任务系统与 Pi 全链路切换

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 21:47) |
| Artifacts | [Artifacts](../artifacts/structured-task-cutover/) |
| Kind | Task |

## Target
- [x] T1: 结构化任务生命周期、图调度、证据与复核、Agent 工作流和 Pi 统一使用新版存储，忽略旧数据且不迁移

## Plan

- [x] 结构化生命周期与依赖解析、证据和复核
- [x] Pi、Agent 和上下文入口切换
- [x] 隔离工作区验证
- [>] 独立复核和最终验证

## Execution Log

### 001 — 范围

旧记录仅用于本轮宿主工作流。新版隔离读写，忽略旧记录且不迁移。

### 002 — 实现与核对

新版 CLI 的 task.json 持有结构化状态，graph.json 只保存图定义。父任务动态读取子任务状态。按就绪集调度，Agent 选择现有执行提供方。Pi 浏览、焦点、SOP 和独立复核使用同一存储，包仅暴露统一 task 和 task-mode。隔离工作区实测旧文件共存、三级父子、两路并行、汇合、结果与整合、版本和门禁、事件历史、R2 反馈交付模拟与漂移拦截。旧工作区 list task 返回空。严格类型通过，task 质量通过，agent-hooks 已有入口预算警告。未运行单测，未启动真实模型执行新版任务。

### 003 — 恢复与集成复查

TR-1 已复现，任务暂停或阻塞时仅标记随任务中断的本地步骤，恢复后重新解析就绪集。独立暂停的步骤须记录解除原因。逐命令执行公开 CLI，两场景分别得到 []、[one]、[two]，原步骤重新开始和完成。TR-2 由宿主在新快照创建后与最终提交前逐项校验。TR-3 公开 CLI 恢复链、原生 Pi 面板与浏览器两分支和汇合、reviewScope→reviewReport→check→report→verify→漂移拦截→恢复并完成均已跑通，使用模拟 Reviewer 反馈。未执行单测。

### 004 — 多轮复核

TR-1 第二轮确认修复。TR-2 第二轮结束后宿主重算 18 个清单文件和额外 7 项证据摘要均匹配。TR-3 和 TR-4 已通过 Pi 原生加载的 reviewScope、reviewReport 与真实 JSON store 在隔离目录模拟三轮：空台账 → TR-1、2、3 → 仅 TR-3 → 清空，nextFinding 依次为 1、4、4、4，留存三次反馈；严格类型检查通过。实际模型反馈由宿主工具模拟输入，未运行单测。

## Task Summary

**结构化任务系统** [存储](../../../bin/tasks/store.js) 与 [Pi](../../../pi/extensions/csl-task-overlay.ts) 切换，保留历史数据供以后迁移。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 单一写入源及统一 Skill | 旧源码仍留存 |
| 稳定性 | B | 原生 TUI 与生命周期模拟、哈希复查 | 未运行完整套件 |
| 完整性 | B | 结构化任务、递归 DAG 和审核接入 | 真实模型调度需重新加载后验证 |

## Result

- T1: 日志 002–004，CLI 与 Pi 及三轮独立反馈模拟、哈希与类型核对
- Review gate: Passed — TR-3 全链路确认，TR-4 三轮复核保留 TR-3 和 nextFinding 4；第三轮无阻断。宿主终审重新核对全部18+7哈希一致。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 复核台账及接入验证
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/structured-task-cutover/evidence/1322d0ab5ca2fd04f5e37e694421a9d4dd4c395a5ae05ad6a89d8d58c0c900ff.json#1322d0ab5ca2fd04f5e37e694421a9d4dd4c395a5ae05ad6a89d8d58c0c900ff
- Evidence: 日志 004
- Task fingerprint: acd5709a282f35554646bef74d2d54554aaa84996508b0bc63aa27a05085d6b2
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/structured-task-cutover/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/structured-task-cutover/evidence/6f821a7192f28ee433af3c18ae05bef00f1c9743ae9a099d443c0538223839e9.json#6f821a7192f28ee433af3c18ae05bef00f1c9743ae9a099d443c0538223839e9 | findings | 7bd5963b89cc96eafe785f9facdc2b0af85307abb041a27a0eeb0673e083d459 |
| 02 | [Round 02](../artifacts/structured-task-cutover/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/structured-task-cutover/evidence/39194492cdf2a6e7f41c492a471fac3e64d0a4bb742f82df902e1bf32bc1f2c6.json#39194492cdf2a6e7f41c492a471fac3e64d0a4bb742f82df902e1bf32bc1f2c6 | findings | 2584554fe4a9f5e2368daf1b62b0615e69bcb5fbbf97dc3a6394d3e93a843e2d |
| 03 | [Round 03](../artifacts/structured-task-cutover/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/structured-task-cutover/evidence/1322d0ab5ca2fd04f5e37e694421a9d4dd4c395a5ae05ad6a89d8d58c0c900ff.json#1322d0ab5ca2fd04f5e37e694421a9d4dd4c395a5ae05ad6a89d8d58c0c900ff | no blocking findings | 417bab62ef09ad2d06317ae031a8637a5c97f2a82328e8bbbaf1623bee7cacdc |

## Verification

- Passed: 最终18+7摘要、tsc、Skill 注册、隔离 CLI 两类恢复和三轮 Pi 模拟通过，旧工作区新版列表空。未跑单测，真实模型新版未验证。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "结构化任务生命周期、图调度、证据与复核、Agent 工作流和 Pi 统一使用新版存储，忽略旧数据且不迁移"
  }
]
```

## 计划

```
[
  {
    "id": "s1",
    "description": "结构化生命周期与依赖解析、证据和复核"
  },
  {
    "id": "s2",
    "description": "Pi、Agent 和上下文入口切换"
  },
  {
    "id": "s3",
    "description": "隔离工作区验证"
  },
  {
    "id": "s4",
    "description": "独立复核和最终验证"
  }
]
```
