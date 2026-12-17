## Scope

Pi 原生子代理的运行、权限、会话归属和结果。

## Spec Context

以架构设计的 S1–S11 和路线图各阶段验收条件为准。S11 规定 P5 写入与协作的阶段边界。Worker 仅提议修改，应用由主代理经 Pi 工具复核执行。P4.3.4 负责上下文压缩，P4.3.3 按存档键协调单写入者、只读快照及清理，S10 规定工作上下文和原始历史分离，S9 规定归档、恢复、统计与确认清理，S8 规定本机恢复与中断处理，S7 管理未领取结果的合并投递、主会话唤醒和 P4.1.2 Explorer 主动通信，文件摘录需主代理批准并经宿主核验，S6 规定普通身份续聊与关闭，独立审查不可续聊，S4 包括后台排队、取消、费用、进度、通知及截断追溯。P1 默认分析保持无工具。Explorer 和 Reviewer 仅可在主代理明确授权的工作区文件和目录内按需只读探索，保留宿主权限检查，单次输出及运行预算受限。补充证据与必审快照分开追踪并复核。Reviewer 需要当前任务快照、独立上下文和完整报告，审查状态由主代理核定。

## Decisions

优先使用 Pi Agent Core 与宿主模型注册表。独立审查必须另行确认权限和证据链。

## Dependencies



## Normative Resources

- {"label":"架构设计","target":"tasks/topics/subagent/resources/architecture.md","purpose":"运行契约与权限","kind":"normative","sha256":"fb0661d86d841ecd32d328ebc261112834452759244a9902aecdaacb906ef968"}
- {"label":"实施路线图","target":"tasks/topics/subagent/resources/roadmap.md","purpose":"阶段与验收","kind":"normative","sha256":"d22e8fa2f89ad2ceffad37868379b8cf9cd60e72602c055271409390bba3114a"}
