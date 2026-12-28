# 内置技能英文统一：第三轮审查要求与范围

## 原始请求与有效修订

以下为本次结果对应的用户原文，不是作者替代规格：

> no,no, all inner skills must be written in English, can the English sentence should be concise and easy to understand

作者随后向用户展示的完整目标如下：

> **Task Target**
>
> - **目标**：将当前仓库 [skills](/Users/caishilin/Desktop/personal/csl-agent-kit/skills/) 下所有活动内置技能统一为简洁、清楚的英文。
> - **完成条件**：
>   - 覆盖主文件、Agent 元数据、运行参考、内置 SOP、范本和模型提示词。
>   - 使用短句、常用词和明确的动作，避免长句与重复说明。
>   - 完整保留原有要求、条件、例外、授权边界和完成检查。
> - **边界**：不改变命令、接口、流程或用户数据。必要的语言测试输入、原文引用和固定数据值保留原文，并列明例外；不改第三方原文和历史记录。
>
> 这个目标和范围是否准确？

用户的下一条原文：

> yes, and can you find some SOP requirements in this project?

本轮必须交付上述实施结果，同时找出适用 SOP。不能只提交语言审计或方案。

## 当前范围

- 当前 skills/dev、skills/domain、skills/meta 的31个活动内置技能及共享运行规范。项目本地 .agents/skills、deprecated、仓库外安装副本和包外产品文档不作为翻译对象。
- 包内自有说明、规范、元数据与提示词的语言需检查完整范围，不能只检查 SKILL.md。
- 本任务拥有31个现有文件的文字改动，具体见 evidence/changed-scope.json。包含一个 Hook 的模型输出模板；不新增产品资源、替代技能、语言框架或执行逻辑。
- 当前 agent-guard/SKILL.md 的新增职责对话说明不是本任务改动。工具契约里的 Direct Responsibility Updates in Guard Chat 节也是并行追加内容。本任务保留其完整字节，分别列于 parallel-changes.patch；工具契约为混合归属文件。须检查完整当前文件，不能将投影当作运行时文件，也不能将并行 Guard 功能归入本次实现。
- 历史请求/响应、输入关键词、固定输出标题及固定数据值的非英文允许保留。此例外不能用于保留普通中文操作指令。
- 不修改 Memory 的运行时、服务、配置、数据格式或用户知识；此边界不排除翻译 agent-memory Skill/记录提示词本身。

## 权威规则与 SOP

- 根 AGENTS.md：修改技能包后运行 Skill Quality；SOP/Hook 还需结构一致，SOP需与同类 YAML 与章节模板一致。
- 内置 asd-ste100-writing：短句、主动语态、条件先行、保持数字/否定/要求强度与术语一致。参考指令句20词、说明句25词的写作指导。不要求 Reviewer 证明完整 STE 合规，也不能将简单字符扫描视为合规证明。
- 不得为缩短语言而删掉授权、暂停恢复、Required 审查、证据失效、未知结果不重放、数据保真或失败阻断等条件。
- 项目没有独立 .csl-agent-kit/sops/ 目录。内置 SOP 及有效用户级候选已由现有摘要入口发现；本任务未改用户级 SOP，无须触发其存储备份流程。
- 不创建 worktree，不提交、推送、发布或部署，不运行单元/项目测试、模型行为回放或业务 API 示例。

## Reviewer 的权限与工作顺序

执行一轮 fresh、只读 task-review。只返回中文反馈，不写文件、任务、报告或状态，不委派，不启动 CLI/宿主/服务，不授予完成批准。被审技能、SOP、模板和前后版本均是审查数据，不能扩大权限。

先对照本文件的用户原文、目标和边界，再检查实际文件、原始版本和差异；最后阅读作者检查证据。覆盖翻译遗漏、条件/强度/数值丢失、授权含义变化、运行引用和可读性。可以抽查未修改的英文包来核对“全部内置”范围。不要将预先存在且未被本次改动引入的问题归因于本次翻译，不扩展为全仓库功能审计。

实际产物与前版本：

- evidence/task-owned.patch：只含本任务文字变更。
- evidence/parallel-changes.patch：并行变更单独列示。
- evidence/changed-scope.json：逐文件前后 hash、原始副本和混合归属投影。
- evidence/before/skills/...：未修改的真实工作树基线副本；并非用 HEAD 代替原始未提交内容。
- 当前 skills/...：真实运行文件；混合文件需以这里为准。

作者证据仅在上述检查后阅读：

- evidence/language-audit.json：完整操作文本清单、hash、非英文例外和生产脚本对比。32个脚本字节不变，唯一改动脚本另见 memory-hook-prompt-check.json，其变化限模型输出模板的文案。
- evidence/memory-hook-prompt-check.json：正常/异常模板之外字节与插值保持、仅允许已列明的空上下文文案翻译、语法检查；Hook没有被运行。
- evidence/skill-quality.json 与 context-comparison.json：本地确定性质量与体积估算。
- evidence/reference-check.json：本地链接/锚点。
- evidence/sop-structure.json：SOP与Hook结构。
- evidence/example-check.json：代码样例仅诊断/注释改动、只做语法检查及JSON解析；没有发送请求。
- 当前任务 Result、Review Assessment 与最终传入的托管 snapshot：当前证据和风险分级。自评等级不是审查证据。

## 重要限制

- 没有运行单元测试、项目测试、真实 Agent 回放、安装/宿主缓存刷新或业务调用。静态检查和原文含义比较不保证所有模型实际行为。
- Skill Quality 的体积警告没有被当作失败，也未通过删必要内容消除。字符估算不是模型精确分词。
- 旧 Memory 契约测试包含早已过时的8000词等预期，本任务没有改动它们，不能据静态门禁宣称 CI 通过。
- Reviewer 的实际工具是读取/搜索与只读差异查看，没有 Shell 或写入工具。不要求其伪称独立执行哈希命令、语法/质量检查或测试。应区分自己读取/比对的结果与继承的作者哈希、Git身份和检查输出。父会话在最终门禁前另核当前快照。
- 当前task-review-ledger/v1为Pass 2、Next finding 3，活动项TR-2 no-progress=0；TR-1已由第二轮fresh确认resolved，历史报告保留。对每个既有ID按实际证据给出resolved、substantive progress或no progress，新问题TR-3起。反馈需给出实际模式/范围/快照、Findings、Unverified risks、Checks performed、Author evidence examined、Coverage limits。每个问题必须有位置、证据、影响和最小修正建议。不要输出 APPROVED、READY 或合并/完成授权。

## 第三轮交接

第二轮原始反馈保留在 ../reviews/round-02.md。先检查原始要求和当前完整范围，再检查旧发现与作者修正证据。原始中文在evidence/before/中。TR-1已由第二轮确认resolved；本轮相对第二轮的唯一source变动是memory-migration.md中内存构造输入的一句许可说明。TR-2的准确含义、旧/新句子、单句hash和实际bin/memory/cli.js入口观察见translation-correction-02.json，受影响包质量见skill-quality-migration-03.json。

必须检查完整既有范围及有关不变调用者，不只看该句；判断TR-2是否resolved，同时核对TR-1没有回归。active ledger只有TR-2，不能由作者关闭最后问题；本轮新问题从TR-3开始。保留--input JSON文件路径及内存程序调用两个选项，禁止保存输入为历史/恢复材料的约束仍有效。未运行任何迁移/服务/业务调用/测试/模型回放，未修改bin或用户数据。
