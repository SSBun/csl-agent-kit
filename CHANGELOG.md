# Changelog

本项目的重要变更记录在此文件中，版本遵循 Semantic Versioning。

## [Unreleased]

### Changed

- Task Target 彩色渲染规范新增字节级标准样例与字面转义判定，明确渲染失败时回退 Markdown。

### Fixed

- `render_ansi` 拒绝字面转义文本（`\u001b`、`\x1b`、`\033`），报错说明应传真实 ESC 字节，避免把转义序列当普通文字输出。

## [5.2.0] - 2026-10-27

### Added

- Task CLI 新增显式文件内容快照、审查报告登记与完整性校验，以及 R0/R1 低风险任务的一次收尾入口。
- 新增长期 Topic 的共享规格、版本采用、任务关联与共享资料索引；新 Topic 默认 Active，支持显式归档与恢复。
- Pi 新增持久化 SOLO 确认模式、Reviewer 模型与 thinking 设置、ANSI 文本渲染工具，以及并排展示的任务和 Topic 导航。
- Codex 生命周期 Hook 可在显式启用后向 iTermate 转发状态。

### Changed

- 探索、分析和只读规划无需通用 Task Target 二次确认；实现请求、用户明确暂停和范围变化保留对应门槛。
- Task 在准备阶段预检验证与审查能力，按内容身份核对审查证据，并在任务记录中保留恢复动作、组件改动摘要及产物导航。
- Context 按来源建立最小 Project Core，再按任务补齐覆盖、检索相关 Packs 并维护受影响的稳定事实；已有文件局部修复时保留其他内容。
- Pi 任务面板保持标题、状态和进度，任务与 Topic 标题可跳转到索引；完整恢复详情保留在任务记录中。

### Fixed

- 同步委派契约的回归断言，避免仍匹配旧文案。
- 改进任务跨文件写入的预备、回滚与恢复失败诊断，并修复窄终端下任务面板的宽度溢出。

### Notes

- 本版本包含尚未单独发布到 npm 的 5.1.0 改动；宿主 plugin manifests 继续采用既有独立版本号。

## [5.1.0] - 2026-09-11

### Added

- CLI 帮助新增当前版本与 npm 更新状态提示。
- `task-maintenance` 支持在确认精确变更集后迁移历史 Task 路径、删除重复产物并清理空目录。

### Changed

- Task Target 对齐按完整授权条款判断是否需要确认；已有明确用户依据的等价目标展示后直接继续，未定项、目标变更与 Safety Confirmation 仍须单独处理。
- 文件交付任务采用主 Agent 自检、fresh 只读 Reviewer 查漏与主 Agent 修复闭环；独立审查不可用或失败时阻塞，不以自审替代。
- Task Review 增加逐问题停滞保护，并在任务规范、证据或父子关系变化后失效过期的审查与验证结果。

### Fixed

- 云效 MQTT 订阅被拒绝时定时重试，并在 dashboard 显示订阅失败详情。
- 云效守护进程退出时停止派发新审批、等待在途工作并清理连接、重试计时器与信号监听。
- Task 解析区分真实章节与代码块、列表及 HTML 中的示例，拒绝重复或畸形的 Review ledger，避免绕过审查门禁。
- Queue 父任务在最终审查后重新记录集成验证，避免完成时因缺少 Verification 被拒绝。

### Removed

- 删除不再使用的云效 Skill 压缩包，避免重复分发。

## [5.0.0] - 2026-09-01

### Added

- 新增 `task-maintenance`，用于在统一确认后删除 Context／Lessons 中已证实失效的内容，并合并可安全合并的记录。

### Changed

- Task 工作流现在由 main session 统一处理 Target 与 Safety Confirmation；`task-plan` 执行交接和 Queue 委派可继承已接受的等价 Target，避免子任务重复确认。
- Canonical task 的持久产物统一存放到 `tasks/artifacts/<task-id>/` 下的 `discussions`、`specs`、`reports` 或 `evidence` 分类目录。
- 默认工作流规则改由 Agent Hooks 注入的 `inner:csl-agent-kit-contract` 提供，安装器不再替换用户的全局 Agent 指令文件。

### Fixed

- Queue 现在拒绝与 parent 或 sibling 规范化后同名的 child task，避免任务图歧义。
- 终端标签标题在数字或简短确认回复后继续使用前序上下文，不再退化成确认词摘要。

### Removed

- 移除 `super-agent` 安装目标、`--no-super-agent` 选项及其全局 `AGENTS.md`／`CLAUDE.md` 软链接机制。
- 移除旧的 `inner:workspace-workflow-gates` Hook 身份。

### Breaking Changes

- `csl-agent-kit install --target super-agent` 与 `--no-super-agent` 不再受支持；Codex、Claude Code 与 Pi 改由内置 Agent Hooks 获取 CSL Agent Kit Contract，Cursor 不提供指令文件替换回退。
- 如配置引用 `inner:workspace-workflow-gates`，需改用 `inner:csl-agent-kit-contract`；旧身份不保留迁移兼容层。

## [4.1.0] - 2026-08-29

### Added

- `create-app-icon` 新增 Chrome Extension 图标材料、Manifest 配置建议和针对小尺寸图标的验证要求。
- 新增仓库专用 Task Target Alignment 评测工作区，包含 64 个 provisional cases、离线 validator／scorer 和 fresh-context 模型评测流程；该工作区不进入共享安装或 npm 包。

### Changed

- Task Target Alignment 引入 Authorization Ledger、L0–L4 guard levels 与独立 S0／S1 Safety Overlay，统一区分琐碎直通、等价意图核对、用户歧义和授权变更。
- 新的或实质修订后的非平凡等价 Target 现在必须展示一次并等待用户确认；已确认且未变化的 Target 不重复确认。

## [4.0.0] - 2026-08-28

### Added

- 新增 `task`、`task-plan`、`task-queue`、共享 Task Target 对齐协议和会话任务聚焦机制，统一跨宿主任务生命周期。
- 新增标准化的 `task-context`、预防型 `task-lessons` 与内置 `skill-quality` 质量门禁。
- 新增 Agent Rules、三级 SOP 路由、macOS 开发 SOP、归档、项目索引和扩展后的 `tldr` 等工作流。
- Pi 新增模型与 thinking level 预设、`/quick`、可点击任务浮层和改进后的动态 Skill 命令。
- `create-app-icon` 新增 10 种内置风格、透明主图处理与平台图标材料生成。
- 新增云效审批、批量处理和本地 daemon/dashboard 能力。

### Changed

- 将 workspace workflow skills 收敛为 `task-*` 家族，并将易变流程下沉到共享 task core 与对齐协议。
- 将 Triggerify 与 Simple Rules 分别收敛为 Agent Hooks 与 Agent Rules；默认行为契约改由内置 Hook 跨宿主注入。
- 共享 Skills 按 `dev`、`domain`、`meta` 重组，CLI、Pi 和 plugin manifests 统一递归发现叶子 Skill。
- `task-context` 不再迁移旧 Context：现有非标准文件从权威来源重写，缺失文件先生成最小 Core 提案并取得确认。
- 将 `adversarial-deliberate` 重命名为 `deliberate`，并强化 effective carrier model、INLINE-FALLBACK 与量化证据要求。
- 将 code review、test triage 和 same-page 流程分别整合为 `task-review`、`bug-fix` 和 `align`。
- 安装器默认输出完整彩色进度，并改进 shell 会话保持、Codex plugin 清理和宿主工作流交付。

### Removed

- 从共享分发中移除 `release` 与 `analyze-project`；发布工作改由具体 SOP 路由，主题理解统一使用 `tldr`。
- 移除已被本项目原生工作流替代的部分第三方 Skills 和旧公开别名。

### Breaking Changes

- 旧 workspace workflow、Triggerify、Simple Rules、code review、test triage、same-page 与 adversarial-deliberate 的公开名称不再保留；调用方需改用对应的新 Skill 名称。
- 旧 Context 顶层记录不再作为 legacy Packs 读取；缺少有效 Project Core 的现有文件会被标准 Core 重写。
- `release` 和 `analyze-project` 不再作为可安装共享 Skill 提供。

## [3.2.0] - 2026-07-31

### Added

- 新增 Triggerify V1 生命周期自动化、持久指令管理和可配置 inner hooks，并支持 Codex、Claude Code 与 Pi 共享运行语义。
- 新增 `adversarial-deliberate`、通用化的 `adversarial-review`，以及跨宿主的隔离 subagent 调度。
- 新增三个 workspace workflow skills 与 Pi task overlay，用于维护上下文、任务生命周期、经验规则和实时任务进度。
- `analyze-project` 新增 develop/learn 双模式及源码驱动的学习验证流程。

### Changed

- Codex 分发收敛为单一 plugin，CLI 与 Pi 统一递归发现共享目录中的叶子 skills。
- Triggerify 重构为共享 facade、存储、规则、运行时和宿主适配层，并增强 Pi 文件变更、终端标题与 session 状态处理。
- 任务记录采用 canonical task 与轻量索引分离的格式，独立审查仅在用户明确要求时启用。

### Removed

- 移除旧 `tips`、`super-agent` skill 和 `ubiquitous-language` skill；持久指令改由 Triggerify 管理，默认 Agent 规则继续由 `super-agent/` 资产分发。

## [3.1.0] - 2026-07-16

### Added

- 导入 13 个选定的 Matt Pocock skills，并为每个技能保留可比较上游更新的 `.repository.json` 元数据。
- 新增仅当前仓库可发现的 `integrate-third-skills` 流程及上游状态/差异检查脚本。

### Changed

- `csl-agent-kit install` 的默认选择改为 Codex skills symlinks 与 Codex plugin hooks。
- CLI 与 Pi 递归发现共享 `skills/` 下的叶子技能，以支持按来源分组的第三方技能。

### Removed

- 移除 `Repo-local .agents/skills links` 安装目标；`.agents/skills/` 仅用于项目本地技能。

## [3.0.0] - 2026-07-15

### Added

- 新增 Pi tips/SOP lifecycle context hooks。

### Changed

- Codex plugin identity 改为 `csl-agent-kit@csl-agent-market`，installer 会清理旧的 `csl@CSL` 和 `csl@csl` 注册。
- tips 改为带必填关键词的 JSON；Codex 与 Pi 每轮静默检查全部 tips，仅在当前 prompt 命中关键词时注入对应 tip；不再支持 `"*"` 全局关键词，旧 Markdown 可经确认后迁移并保留 `.bak` 备份。
- tips 候选上下文压缩为一行适用/优先级说明和命中的条目，避免每轮重复注入冗余前言。
- 交互式 `csl-agent-kit install` 会记住已确认的 integrations，并在下次打开 checklist 时自动预选；显式安装参数不会覆盖该记录。

### Removed

- 移除与 `tasks/todo.md`、`tasks/context.md` 职责重复的 `handoff-save` 和 `handoff-restore` skills。

## [2.0.0] - 2026-07-10

### Added

- 新增 `csl-agent-kit` npm CLI，提供基于 `prompts` 的交互式安装面板。
- 新增 Cursor、Codex skills、Codex plugin hooks、Pi package 与 repo-local link 安装目标。
- 新增 `--dry-run`、`--json`、`--verbose`、`--color` 与 `--no-color` CLI 参数。
- 新增默认彩色、按 integration 聚合的安装结果输出及 Node CLI 回归测试。
- 新增 Pi 动态 skill slash-command aliases 与 OpenAI Codex Fast Mode extension。
- 新增 `super-agent`，用于备份目标 agent 配置并把默认 `AGENTS.md` 软链接到目标位置。

### Changed

- 项目从 CSL Skills 更名为 CSL Agent Kit，npm package 改为 `@ssbun/csl-agent-kit`。
- Plugin namespace 统一为 `csl`，Claude 命令改为 `/csl:<skill>`。
- 本地用户数据目录改为 `~/.csl-agent-kit/`。
- `scripts/install.sh` 改为 npm CLI 的薄包装入口，安装逻辑由 Node 完整实现。
- SOP Manager 改进 SOP 路由字段、候选匹配、summary 输出与流程型/规则型示例。
- Release skill 改为只路由真实存在的具体 release SOP。

### Removed

- 移除旧 `~/.ssbun-skills/` fallback、迁移逻辑和 `SSBUN_TIPS_*` 环境变量兼容。
- 移除旧 `inject-may-agents` skill，替换为 `super-agent`。
- 移除空壳 `release-orchestrator` SOP。

### Breaking Changes

- 旧 `/CSL:<skill>` namespace 不再保留；改用 `/csl:<skill>`。
- 旧 `~/.ssbun-skills/` 路径不再读取；用户数据只使用 `~/.csl-agent-kit/`。
- 旧 `inject-may-agents` invocation 不再存在；改用 `super-agent`。

[Unreleased]: https://github.com/SSBun/csl-agent-kit/compare/v5.0.0...HEAD
[5.0.0]: https://github.com/SSBun/csl-agent-kit/compare/v4.1.0...v5.0.0
[4.1.0]: https://github.com/SSBun/csl-agent-kit/compare/v4.0.0...v4.1.0
[4.0.0]: https://github.com/SSBun/csl-agent-kit/compare/v3.2.0...v4.0.0
[3.2.0]: https://github.com/SSBun/csl-agent-kit/releases/tag/v3.2.0
[3.1.0]: https://github.com/SSBun/csl-agent-kit/releases/tag/v3.1.0
[3.0.0]: https://github.com/SSBun/csl-agent-kit/releases/tag/v3.0.0
[2.0.0]: https://github.com/SSBun/csl-agent-kit/releases/tag/v2.0.0
