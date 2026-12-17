# Task System 2.0 · 可组合任务系统

- Schema: topic/v1
- Id: task-system-v2
- State: Active
- Revision: 49f348d52752c560fe0aeffc5ca63a4497a0b7457ba4e9a51e984b049a3c9e57

## Scope

维护 CSL Agent Kit 下一代可组合任务系统，覆盖统一入口、自适应规划、任务图、本地持久化、执行恢复和验收。

## Spec Context

TS-01 用户通过 task 或自然语言表达目标。移除独立的 task-plan 和 task-queue 外部概念，Agent 按复杂度调用内部规划能力，遵守只规划、暂停和授权边界。

TS-02 内部任务图统一表达步骤、独立交付、产物依赖和顺序。计划与进度视图基于同一份结构生成。

TS-03 项目内使用有格式、有版本的本地文件保存任务、计划修订、运行及证据。进程退出后可按需恢复，无需在内存或上下文中保留所有计划。

TS-04 保留目标验收、独立审查、权限和可恢复性。历史记录或计划采纳不能自行授予执行权限。

## Decisions

允许重构旧接口。存储布局及切换方案先经设计和验证，明确迁移后才切换，禁止同时维护两套可写事实。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |
| [文件存储决策](<task-system-v2/resources/storage-decisions.md>) | reference | 当前采用的文件格式和数据所有权 | - |
| [早期存储草案（已取代）](<task-system-v2/resources/local-storage.md>) | reference | 保留原方案的历史背景 | - |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [可组合任务系统架构设计](<../tasks/composable-task-system.md>) | member | self:composable-task-system | 定义统一架构及本地存储设计 | local |
| [Task System 2.0 文件存储首版](<../tasks/implement-task-storage-v2.md>) | member | self:implement-task-storage-v2 | 实现文件存储与恢复入口 | local |
| [统一 tasks 命令入口](<../tasks/rename-tasks-cli.md>) | member | self:rename-tasks-cli | 统一任务存储命令名称 | local |
| [新任务系统 Pi 面板设计](<../tasks/design-pi-task-panel.md>) | member | self:design-pi-task-panel | 设计 Pi 任务面板及交互边界 | local |
| [Pi 统一工作区面板交互预览](<../tasks/workspace-widget-preview.md>) | member | self:workspace-widget-preview | 用模拟数据预览统一工作区面板的布局和去重 | local |
| [统一 Pi 任务与子代理面板](<../tasks/unify-task-agent-panel.md>) | member | self:unify-task-agent-panel | 正式 Pi 面板按显式任务引用归组执行摘要，浏览任务与主题 | local |
