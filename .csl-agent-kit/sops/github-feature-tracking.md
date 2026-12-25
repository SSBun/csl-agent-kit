---
name: github-feature-tracking
description: Track agreed CSL Agent Kit backlog items in GitHub Issues and link their implementation.
when_to_use: Use when deferring an agreed feature, improvement, bug fix or technical debt item, triaging GitHub Issues, or linking implementation work to a tracked requirement.
aliases:
  - GitHub Issues
  - 功能追踪
  - 未实现需求
  - 技术债务
  - 需求去重
do_not_use_when:
  - The user is brainstorming without agreeing to track an item or explicitly asks to keep it private.
---

# SOP: 用 GitHub Issues 跟踪项目需求

## 1. 目的

用[项目议题](https://github.com/SSBun/csl-agent-kit/issues)追踪已商定、尚未交付的功能、改进、缺陷和技术债务。保留可验证的完成条件和实现链接。

## 2. 范围

只适用于 `SSBun/csl-agent-kit`。复杂方案保留在 Proposal，具体执行和证据保留在 Task。临时讨论、已撤回建议、单次环境故障和仅缺审查记录的工作不自动建单。只读请求不触发远程写入。

## 3. 操作规则

- 先确认仓库、账号、可见性和发布授权。公开内容仅含适合公开的产品事实。不得上传私人会话、凭据、主机路径、原始轨迹或敏感配置。
- 按独立验收结果划分议题。相同需求沿用原编号。用户同意记录方向但实现方案未定时，标明设计讨论。
- 已获授权的范围内直接处理。创建议题不授权实施、推送、改写既有议题或关闭议题。

## 4. 流程

1. 找到需求来源、当前版本及实际入口，核对调用路径和验收证据。只记录剩余差距。历史任务状态和提案状态仅作线索。
2. 按中英文关键词、模块、同义词和验收条件检索开放及已关闭的 Issues，并查看关联 PR。翻页至覆盖候选范围。核对已关闭原因和交付版本，避免把旧需求或已合并工作重新建单。
3. 记录匹配编号。没有匹配项且允许发布时，写明现状、预期行为、边界、可检查的验收条件和公开来源。使用仓库已有标签。发布前复查重复项和敏感信息。
4. 串行创建，每次写入至少间隔 5 秒。回读并核对仓库、编号、标题、正文、标签和状态。在 Task 中保存 URL。已有 Proposal 时保留关联，避免复制整份设计。
5. 开发时在 Task 引用中加入议题 URL。提交或 PR 使用 `Refs #编号` 关联。仅在已有关闭授权且核实验收和交付后，使用关闭关键词或关闭操作，并回读实际状态。部分交付保留开放状态。

## 5. 异常处理

- 权限不足、项目不匹配或内容不宜公开时，保留本地草案，报告阻塞原因。
- 写入超时或回执不明时，先回查远端。发现匹配项就复用，无法排除已写入时暂停该项。限流时遵循服务端等待时间和重试限制。
- 已关闭议题有新证据时，先判断是否为回归或独立范围。未经授权不重开、不覆盖原议题。批量任务中断后按已核验的编号续办。

## 6. 完成条件

- [ ] 每项需求已有核实过的议题链接，或有明确的跳过、合并、阻塞理由。
- [ ] 新建项已回读，验收条件清晰，公开内容符合授权范围。
- [ ] 已开展的实现工作可追溯到对应议题，关闭状态与交付证据一致。
