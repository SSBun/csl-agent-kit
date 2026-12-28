---
legacy: true
task_id: plan-guard-state-reconciliation
reason: historical
source_sha256: 4ac4108a5593ba1dd393ebeb1944c71dd21107fbfaa388eb6a8e6e34182c5777
---

# 调查 Guard 漏感知主会话停止并设计高频状态对账

**归档原因**　历史导入记录　·　**原状态**　Pending (2026-12-13 10:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/plan-guard-state-reconciliation/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/plan-guard-state-reconciliation/original.md)

```
# 调查 Guard 漏感知主会话停止并设计高频状态对账

| Field | Value |
| --- | --- |
| Status | Pending (2026-12-13 10:25) |
| Kind | Plan |

## Scope

只读调查当前Guard主会话状态触发链并形成可实施方案，不修改产品代码、配置或运行中的Guard，不执行测试。针对正常收敛／错误后应继续监督却无反应的情况；人工中止、等待用户、分支切换、显式定时限制和未知投递继续保持约束。

## Decisions

采用每主会话共享的轻量状态对账器，复用现有TargetBridge定时检查作为兜底，不按Guard数量建立重复轮询，不新增模型监控Agent。事件仍是实时主路径；定时采样负责发现漏失的状态／终态变化。检测频率与业务监督计划分离；先用现有1秒周期验证可靠性，确有延迟需求再配置更快周期。

## Plan

1. 建立轻量宿主状态快照：绑定会话／owner身份、isIdle、hasPendingMessages、人工停止／等待状态、当前分支或最新终态消息标识。避免在高频采样中调用完整history投影或逐Guard重复读取。
2. 真实agent_settled事件与兜底观察进入同一收敛入口，先按会话与终态标识去重，再更新revision、投递账本和Guard触发记录。除running→idle边沿，还要检查idle→idle期间的终态标识变化，以捕获采样间隔内完成的短执行。
3. 仅对可证明正常结束或错误结束的候选生成target_settled／target_error；要求宿主idle、无排队消息且停止／等待约束未生效。无有效历史游标的首次附着先建基线，不把旧历史当成新停止；恢复已有有效游标时对账期间漏失的终态。原因不明时记录状态异常，不自动续跑。可连续两次观察确认稳定，或使用等效防抖。
4. 通过现有Core触发路径唤醒各自有资格的Guard，保留generation／owner／scope检查、sleeping／定时计划、paused／completed、用户等待、未知投递和串行投递边界。定时检查不直接调用evaluate_goal或向主会话发指令。
5. 记录检测来源event／reconcile、终态标识、去重结果及未唤醒原因，区分“没看到变化”和“看到但被约束阻止”。主会话事件循环阻塞／进程退出继续由独立daemon心跳和owner失效逻辑处理，主进程内对账器不宣称覆盖此类故障。
6. 后续实现按当时授权做验证：漏掉settled事件、漏掉running事件、短执行、重复／延迟事件、多Guard、Guard忙、排队消息、自动重试／压缩、Esc／人工暂停、分支切换、仅定时监督、旧投递未知和重载基线。当前不运行测试。完成实现前复核变更范围及所需独立审查能力。

## Execution Log

### 001 — 已有检查与漏触发路径

pi/extensions/csl-guard.ts第373行从agent_settled调用bridge.event("settled")，桥接层据此完成账本更新并调用core.stopped。bridge.js第105行已有1秒tick/pump；daemon.js第599行已有2秒心跳及目标status查询。core.js第120行在execution.started为真、没有trigger且没有到期wakeAt时直接返回。tick／status轮询本身未补出终态触发，因此“Guard已开始监督，随后settled事件漏失，主会话变空闲而无queued／pending／due wake”是一条静态可达的无新评估路径。尚无现场日志证明用户具体故障就属于该路径，未认定Socket丢包。

### 002 — 宿主语义及方案约束

Pi 1.10.0扩展文档说明agent_end之后仍可能自动重试、压缩或处理队列；agent_settled才是最终通知。ctx.isIdle覆盖运行、重试、压缩重试和排队继续阶段。当前adapter.status还会构造公开history获取lastResult，因此提高频率前应将轻量执行状态与证据投影分开。桥接层对aborted主动pause Guard；这些约束不能因新对账器而被绕过。定向记忆检索无匹配记录。

## Target

- [ ] T1: 形成基于当前代码的主会话状态对账方案，补偿漏事件并及时触发Guard监督，同时保留人工停止、等待用户和未知投递的边界；不改实现。
```

## 范围

```
只读调查当前Guard主会话状态触发链并形成可实施方案，不修改产品代码、配置或运行中的Guard，不执行测试。针对正常收敛／错误后应继续监督却无反应的情况；人工中止、等待用户、分支切换、显式定时限制和未知投递继续保持约束。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "形成基于当前代码的主会话状态对账方案，补偿漏事件并及时触发Guard监督，同时保留人工停止、等待用户和未知投递的边界；不改实现。"
  }
]
```
