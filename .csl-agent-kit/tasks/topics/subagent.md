# Subagent 子代理系统

- Schema: topic/v1
- Id: subagent
- State: Active
- Revision: 42d979c963d10f9f11598922d10a30eed1e4198167f61d53203ecddcb67ce9a1

## Scope

Pi 原生子代理的运行、权限、会话归属和结果。

## Spec Context

以架构设计的 S1–S11 和路线图各阶段验收条件为准。S11 规定 P5 写入与协作的阶段边界。Worker 仅提议修改，应用由主代理经 Pi 工具复核执行。P4.3.4 负责上下文压缩，P4.3.3 按存档键协调单写入者、只读快照及清理，S10 规定工作上下文和原始历史分离，S9 规定归档、恢复、统计与确认清理，S8 规定本机恢复与中断处理，S7 管理未领取结果的合并投递、主会话唤醒和 P4.1.2 Explorer 主动通信，文件摘录需主代理批准并经宿主核验，S6 规定普通身份续聊与关闭，独立审查不可续聊，S4 包括后台排队、取消、费用、进度、通知及截断追溯。P1 默认分析保持无工具。Explorer 和 Reviewer 仅可在主代理明确授权的工作区文件和目录内按需只读探索，保留宿主权限检查，单次输出及运行预算受限。补充证据与必审快照分开追踪并复核。Reviewer 需要当前任务快照、独立上下文和完整报告，审查状态由主代理核定。

## Decisions

优先使用 Pi Agent Core 与宿主模型注册表。独立审查必须另行确认权限和证据链。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |
| [架构设计](<subagent/resources/architecture.md>) | normative | 运行契约与权限 | fb0661d86d841ecd32d328ebc261112834452759244a9902aecdaacb906ef968 |
| [实施路线图](<subagent/resources/roadmap.md>) | normative | 阶段与验收 | d22e8fa2f89ad2ceffad37868379b8cf9cd60e72602c055271409390bba3114a |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [建立 Subagent Topic 与架构和路线图](<../tasks/subagent-spec.md>) | member | self:subagent-spec | 建立规格 | local |
| [建立 Subagent 规格空间并交付 Pi 首阶段运行能力](<../tasks/bootstrap-subagent-runtime.md>) | member | self:bootstrap-subagent-runtime | 首阶段实现与集成 | local |
| [实现 Pi 只读子代理执行与控制](<../tasks/pi-readonly-subagents.md>) | member | self:pi-readonly-subagents | 首阶段实现与集成 | local |
| [验证 Pi 实际模型并接入独立子代理审查](<../tasks/subagent-review-integration.md>) | member | self:subagent-review-integration | 推进规格与阶段验收 | local |
| [核实当前 Pi 模型的并发与取消](<../tasks/verify-real-pi-subagents.md>) | member | self:verify-real-pi-subagents | 真实模型核验与独立审查接入 | local |
| [Pi 角色和快照只读审查接入](<../tasks/implement-pi-reviewer.md>) | member | self:implement-pi-reviewer | 真实模型核验与独立审查接入 | local |
| [P2 子代理按需探索授权工作区](<../tasks/subagent-workspace-access.md>) | member | self:subagent-workspace-access | 按需探索与额外证据复核 | local |
| [验证 P2 真实模型并交付 P3 后台交互与调度](<../tasks/subagent-background-management.md>) | member | self:subagent-background-management | 真实模型核验与后台交互 | local |
| [真实模型验证 P2 检索与独立审查](<../tasks/verify-p2-live.md>) | member | self:verify-p2-live | 真实模型核验与后台交互 | local |
| [实现 Pi 子代理后台队列与终端面板](<../tasks/implement-p3-subagents.md>) | member | self:implement-p3-subagents | 真实模型核验与后台交互 | local |
| [P4.1 子代理在当前 Pi 会话内持续对话](<../tasks/subagent-session-continuation.md>) | member | self:subagent-session-continuation | 当前会话内续聊 | local |
| [P4.1.1 子代理异步结果自动投递](<../tasks/subagent-result-delivery.md>) | member | self:subagent-result-delivery | 自动投递 | local |
| [P4.2 子代理本地持久化与重启恢复](<../tasks/subagent-session-persistence.md>) | member | self:subagent-session-persistence | 本地持久化与恢复 | local |
| [P4.3.1–P4.3.2 子代理生命周期与存储管理](<../tasks/subagent-lifecycle-storage.md>) | member | self:subagent-lifecycle-storage | 生命周期与存储 | local |
| [P4.3.1 子代理归档恢复与生命周期统计](<../tasks/subagent-archive-restore.md>) | member | self:subagent-archive-restore | 生命周期与存储 | local |
| [P4.3.2 本地存储统计与确认清理](<../tasks/subagent-storage-cleanup.md>) | member | self:subagent-storage-cleanup | 生命周期与存储 | local |
| [P4.3.4 复用 Pi 原生接口压缩子代理上下文](<../tasks/subagent-context-compaction.md>) | member | self:subagent-context-compaction | Pi 原生上下文压缩 | local |
| [P4.3.3 子代理存档单写者锁](<../tasks/subagent-session-ownership.md>) | member | self:subagent-session-ownership | 跨进程写锁 | local |
| [P4.1.2 子代理主动通信与受控访问申请](<../tasks/subagent-parent-communication.md>) | member | self:subagent-parent-communication | 主动通信 | local |
| [P5 规范与虚拟工作区基础](<../tasks/subagent-p5-foundation.md>) | member | self:subagent-p5-foundation | P5 设计与工作区基础 | local |
| [P5 写入协作规范与分阶段验收](<../tasks/subagent-p5-spec.md>) | member | self:subagent-p5-spec | P5 设计与工作区基础 | local |
| [P5.1 隔离的内存草稿工作区](<../tasks/subagent-virtual-workspace.md>) | member | self:subagent-virtual-workspace | P5 设计与工作区基础 | local |
| [P5.2–P5.8 逐阶段实现、测试与修订](<../tasks/subagent-p5-delivery.md>) | member | self:subagent-p5-delivery | 逐阶段实施与回归 | local |
| [P5.2  Worker 与授权](<../tasks/subagent-p5-2.md>) | member | self:subagent-p5-2 | 逐阶段实施与回归 | local |
| [P5.3  变更集管理](<../tasks/subagent-p5-3.md>) | member | self:subagent-p5-3 | 逐阶段实施与回归 | local |
| [P5.4  安全应用](<../tasks/subagent-p5-4.md>) | member | self:subagent-p5-4 | 逐阶段实施与回归 | local |
| [P5.5  并行协作](<../tasks/subagent-p5-5.md>) | member | self:subagent-p5-5 | 逐阶段实施与回归 | local |
| [P5.6  审查集成](<../tasks/subagent-p5-6.md>) | member | self:subagent-p5-6 | 逐阶段实施与回归 | local |
| [P5.7  三方合并](<../tasks/subagent-p5-7.md>) | member | self:subagent-p5-7 | 逐阶段实施与回归 | local |
| [P5.8  实体隔离](<../tasks/subagent-p5-8.md>) | member | self:subagent-p5-8 | 逐阶段实施与回归 | local |
| [P5 真实模型端到端协作验证](<../tasks/verify-p5-c2c.md>) | member | self:verify-p5-c2c | 真实模型 C2C 验证 | local |
| [迁移到 Pi 专用框架并清理旧宿主集成](<../tasks/pi-only-framework.md>) | member | self:pi-only-framework | 取消跨宿主适配，明确 Pi 专用框架 | local |
