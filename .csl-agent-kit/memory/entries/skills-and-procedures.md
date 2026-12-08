---
title: 技能与流程生态
summary: Skill与SOP的组织、发现、导入、分发及编写原则；包括项目理解工具的职责边界与DDD指导方法的设计侧重点。
---

- [2026-11-05] 第三方整合入口仅本仓库，vendored叶子放skills/<source-group>/<skill>/，.repository.json保留repository/sourcePath/ref/commit/license/upstreamStatus，许可证在来源分组根。数量 MUST 现场查询；status按来源/ref复用临时检出并比较导入commit，diff区分上游新增变化和相对本地差异，--patch才输出逐行补丁。
- [2026-11-05] 共享CLI/Pi递归枚举skills叶子，以frontmatter名称公开；项目流程在受版本控制的.agents/skills/，MUST 排除共享发布、全局安装及共享命令，MUST 检查链接不会重新暴露并移除仅为此生成链接的选项。Pi slash alias默认转Skill请求；archive使用调用前会话文件、工作区与active leaf，MUST NOT 把归档命令和压缩摘要当原始对话。
- [2026-11-05] 移动、删除或重命名Skill/alias时 MUST 检查README、manifest、安装枚举、规则、Authority、测试和路径构造；MUST 解析根变量、相对路径与生成消费者，MUST NOT 只搜完整旧字符串。MUST 只暴露canonical替代名、确认当前路径存在，MUST NOT 批量改历史；导入更新还 MUST 核对来源元数据与发布包内容。
- [2026-11-05] 分发技能的运行指导 MUST 随包自包含，项目RFC除非明确纳入否则仅背景；Agent模板/example MUST NOT 含作者机器include，私有配置可有。孤立agents接口目录 MUST 先查运行及打包依赖，MUST 仅在无用途且获授权时删除。
- [2026-11-05] 要求清空目标再列候选时，MUST 保持清空结果，推荐不授权重装。Caveman压缩自然语言冗词，Ponytail约束代码清晰和实现规模；可互补，MUST NOT 因都强调简洁就当作重复。
- [2026-11-05] 本机~/Desktop/test/skills是mattpocock/skills参考仓，按engineering/productivity/misc/personal/in-progress/deprecated分类；使用前 MUST 复核路径。
- [2026-12-01] SOP发现器 `skills/meta/agent-sops/scripts/sop-summaries.sh` 与 `sop-candidates.js` 从本地目录直接枚举 `*.md`：内置为技能目录下的 `sops/`，用户为 `$CSL_AGENT_KIT_SOPS_DIR`，未设置时为 `${CSL_AGENT_KIT_HOME:-~/.csl-agent-kit}/sops/`，项目已统一为 `<当前工作目录>/.csl-agent-kit/sops/`（候选器可显式传workspace）。旧 `.agents/sops/` 不再作为项目读取目录，其他项目的旧文件需迁入新目录才会被读取。名称取frontmatter的name，缺省取文件名；同名按项目>用户>内置暴露，发布无独立注册表。源码路径切换不证明已安装宿主或现有会话加载新版；迁移 MUST 仅涉及Kit数据，MUST 确认兼容后显式迁移，MUST NOT 双写或凭目录猜权威，MUST NOT 扩张搬迁授权。
- [2026-11-05] Native hooks用sop-summaries生成摘要、sop-candidates路由，Pi传ctx.cwd；发现/注入改变时 MUST 核对脚本、Pi适配与对应回归，源码或测试不证明已加载。代码风格入口为agent-sops的code-style SOP，语言细则在references/code-style/，Swift为swift-style.md。
- [2026-11-05] SOP确认模式以agent-sops的Priority boundary为准；SOLO只跳过授权范围内确认暂停，身份、防重复、平台限制和验证 MUST 保留，MUST NOT 通过改用户SOP切换模式。
- [2026-11-05] SOP示例默认轻量元数据version/update_date，MUST NOT 无需求加入id、owner及多级审批治理字段。语言 MUST 服从现行指令，无全文要求时 MUST NOT 把局部字段约束扩大到全文。Swift具体风格按主题收录，MUST 只对精确语法/布局配最小代码例，适用顺序归主SOP。
- [2026-11-05] Repo Map MUST 聚焦经文件结构、CodeGraph、调用关系和代码阅读确认的职责、边界、关键类型与流程，MUST NOT 重复显见项目名/语言/框架inventory或展开实现细节。
- [2026-11-07] 安装--all/--target按显式选择，--yes用默认codex-plugin且不读保存选择；交互复用有效保存值，无值时也默认codex-plugin。目标为cursor/codex-plugin/pi，MUST NOT 替换全局指令文件，MUST 拒绝super-agent旧选项。同次多选提交已授权同一范围，MUST NOT 追加通用确认；范围或不可逆风险变化、Task目标及独立安全门 MUST 保留。移除prompt MUST 同步移除读取和guard。
- [2026-12-03] 用户此前将内置 SOP 收敛为 code-style 及其语言参考，其余平台和专门场景 SOP 归用户级；当前明确要求 Concept Metro 改为内置规则型 SOP，MUST NOT 用此前收敛选择否定这一具体要求，也 MUST NOT 据此将其他用户级 SOP 自动迁回内置。macOS五项、swift-api-design及monospace-circuit-diagrams位于~/.csl-agent-kit/sops/，相关依赖参考随SOP放在用户级，后续维护 MUST 保持相对引用有效。前台报告 Concept Metro 已迁至 `skills/meta/agent-sops/sops/concept-metro.md`，原 `skills/dev/concept-metro/` 已移除，仅维护一份正文，SOP加载器识别为 `built-in` 且摘要和候选入口均能发现；这些发现结果不证明真实会话会自动选用。
- [2026-11-13] 本项目设计 DDD 指导时，用户把理解各层和组件之间的逻辑关系视为主要收益。设计侧重先把逻辑抽象到恰当的领域模型与架构层次，再据此设计层间接口，并用适合语言的接口机制（如 protocol）隔离组件。指导涵盖功能开发、缺陷修复和代码优化，具体流程以用户级 `~/.csl-agent-kit/sops/ddd-agent-development.md` 为准。验证指导是否改变 Agent 行为时 MUST NOT 将 SOP 生成、格式检查或发现器列出视为实际行为证据。
- [2026-12-03] 本项目停用技能 MUST 集中到现有 `deprecated/`，MUST NOT 为同一用途另建 `archive/`。本次停用范围为 `deliberate`、`adversarial-review`、`analyze-project`、`release`、`zhihu`；归档 MUST 完整保留文件、排除活动发现及分发并处理必要活动引用，MUST 保留 `task-review` 和普通审查机制，MUST NOT 修改历史任务与报告。前台报告五项已集中于 `deprecated/` 并添加停用说明，Claude显式清单及README已更新；依赖实际宿主发现状态时仍需现场核对。
- [2026-12-07] 用户将 `skills/meta/task/SKILL.md` 视为最重要的核心技能，要求其上下文 MUST 全部使用英文，作为主入口 MUST 尽可能保持简短，并指出 `deprecated/` 目录解释等历史说明需要审视。用户进一步确认主技能 MUST 仅保留 CSL Agent Kit 任务系统的核心概念，详细信息 MUST 由其他独立技能文件承载，供 Agent 按需读取。用户随后明确本项目所有内置技能 MUST 用英文编写，英文句子 MUST 简洁、易懂；范围不再限于 Task 主技能或 Task／Agent 系列。该要求适用于内置技能，MUST NOT 据此将所有回复或其他本机文档改用英文，也不构成其他项目的语言偏好；上述五项停用技能的集中归档、完整保留文件及普通审查义务不因此撤销。前台报告此前 Task 主入口已仅保留核心概念及技能选择，执行流程移入 `task-execute`，记录、自评和产物规则按阶段读取其参考文件；记忆维护未独立核验产物，实际契约以当前技能为准，该 Task 完成报告不证明所有内置技能已完成英文统一。
- [2026-12-08] 用户此前确认 Task 重构删除 `task-maintenance`、不新增替代维护技能，并移除 Task 主技能及拆分说明中的旧 Memory 介绍、不搬入 `task-execute`；前台报告已完成，未独立核验。该 Task 重构当时保留 Memory 运行时代码、服务、配置及数据的范围限制，MUST NOT 被推广为后续禁止移除 Memory 的要求。用户现明确要求完整移除本项目现有 Memory 系统，MUST 包括 Dashboard、后台服务及对应 Skill；此前临时关闭和另行重写的背景 MUST NOT 被用来缩减本次移除要求。助手提出旧系统完整移除、已保存记忆文件原样保留的方案并询问确认，但所供增量没有用户答复或实施结果；保留记忆文件尚不是用户确认的边界，MUST NOT 将移除请求表述为已完成，也 MUST NOT 据此认定新系统选型或实现已获确认。
