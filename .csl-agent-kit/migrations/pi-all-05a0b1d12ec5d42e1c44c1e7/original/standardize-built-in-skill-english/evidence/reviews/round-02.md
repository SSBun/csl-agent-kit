# Review round 02

- Schema: task-review-report/v1
- Task: standardize-built-in-skill-english
- Round: 02
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61.json#e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61
- Task fingerprint: 6a75b306b62b06f19eeed6cbcdfaa7f2041499742e1d16939bc7cb41c26e110e
- Outcome: findings
- Mode: independent subagent
- Run: 6386af98-6c46-4634-8bc2-df922abe6192

## Reviewer feedback

## 审查模式

`Review mode: independent subagent`。本轮是 fresh 子代理的独立只读反馈，未采用自审回退。环境仍提供共享项目历史摘要，因此不自称完全盲审。

实际仅使用文件读取、发现和搜索工具。未运行 Shell／CLI、测试、模型回放、业务示例、服务操作或嵌套宿主；未委派、写文件或改变任务状态。检查顺序为原始要求、实际产物与前后差异，然后才读取作者证据及旧反馈。

## 实际范围与快照身份

Owning Task：`standardize-built-in-skill-english`，本次按传入的 In Review／R2 Required 范围审查。

审查依据是用户原始请求、已接受 Target 和第二轮边界。文件发现返回31个活动内置技能入口。已完整分页阅读2167行任务投影差异、31文件前后映射，并直接读取这31个当前文件的完整内容。

检查覆盖主文件、Agent 元数据、运行参考、内置 SOP、范本和 Memory Hook 模型输出模板；另抽读未修改的 Task、TLDR、Bug Fix、Venom CLI，以及相关运行入口。

传入快照为：

```text
snapshot:.csl-agent-kit/tasks/artifacts/standardize-built-in-skill-english/evidence/e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61.json#e4dc31f60122780dcc092c0f6d8eec5ade17207f1e70cff4d32e9955f053ce61
```

已读取清单部分正文并搜索其源文件覆盖范围。没有独立计算哈希或核验 Git 身份；以上身份属于传入及作者记录的托管身份。当前文字发现来自直接读取，不依赖哈希记录推断。

Guard 主文件及工具契约均已完整读取。并行补丁实际包含职责对话和 Viewer 生命周期控制内容；这些作为当前完整文件的上下文检查，不作为本次语言统一的功能交付。

## Findings

### TR-2 — P1／Concern：把可选的内存输入方式译成唯一允许方式

**位置**：[memory-migration.md](/Users/caishilin/Desktop/personal/csl-agent-kit/skills/meta/agent-migration/references/memory-migration.md:39)，第39行。

**问题与证据**：

真实工作树基线的“预览与执行”章节写道：

> 编程调用对应 `migration.upgrade({...scopeOptions, prepared: puts})`，可仅在内存中构造输入。

当前英文为：

> The programming equivalent is `migration.upgrade({...scopeOptions, prepared: puts})`. **Input may be built only in memory.**

原文表示可以选择不落盘、仅在内存中构造输入。当前英文中 `only in memory` 限制了允许的构造位置，通常表示输入只能在内存中构造。这将可选方式改成了排他限制。

该限制还与同文件第35行明确支持的 `upgrade --input <JSON-file>` 路径冲突。相关未修改调用方 [cli.js](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/memory/cli.js:103) 仍通过 `input(args["--input"])` 读取准备好的文件，再传给 `migration.upgrade`。因此这不是运行时取消文件入口，而是本次翻译引入了不一致的操作规范。

**影响**：

严格遵循译文的 Agent 可能拒绝原本允许的临时 JSON 文件流程，或为满足“只能在内存中构造”而改变调用方式。该变化违反 T2 中保留原有条件、命令和接口含义的要求。未观察到实际迁移失败；这里确认的是操作契约发生了含义变化。

**最小修正**：

只调整该句，明确这是额外可选方式，例如：

> For programmatic calls, you can also build the input entirely in memory.

保留现有“不把输入保留为历史或恢复资料”的限制即可，无需修改 CLI、迁移运行时或用户数据。

## 旧问题逐项分类

| ID | 本轮分类 | 当前证据 |
| --- | --- | --- |
| TR-1 | **resolved** | [agent-memory/SKILL.md](/Users/caishilin/Desktop/personal/csl-agent-kit/skills/meta/agent-memory/SKILL.md:81) 当前写为 `A maintenance batch may make no changes.`。已直接对照完整中文基线的“允许零修改”，确认恢复了无修改结果的许可含义，没有否定其他修改的有效性。配套 recording prompt 仍写明 `No change is a valid result.`，两处含义一致。 |

本轮读取的唯一活动账本记录为 Pass 1、Next finding 2、TR-1 no-progress=0。新问题沿用下一个编号 TR-2，没有写入、删除或重新编号账本。

## 未验证风险

**阻止 Target 核实的独立证据缺口**：

未确认另一项需要单独编号的 Target 阻断证据缺口。TR-2 是已有原文、当前译文及接口入口支持的确认问题，不是缺少行为测试。

**验证与身份限制**：

- 没有独立重算快照、文件哈希或 Git 身份，也不能证明审查期间所有文件持续未变。最终当前字节与托管快照的绑定仍依赖 owner 的终端门禁。
- 未运行测试、真实 Agent 回放、安装或缓存刷新。静态比较不能保证所有模型的实际执行结果。
- 未做完整 ASD-STE100 认证。检查重点是清楚、简短，以及主体、条件、否定、许可、数值和边界是否保持。
- 作者记录中的13个上下文体积警告仍需作为限制披露。其中 Yunxiao 和 Agent Migration 是本轮翻译后新增警告；字符估算不是精确分词，也不直接证明实际模型上下文表现。

这些限制不要求本轮越权运行测试或业务操作。

## 实际执行的检查

- 首先读取 `review-requirements-02.md`，核对用户原文、接受目标、语言例外及禁止操作。
- 完整阅读任务投影差异和范围映射；全部截断位置均通过分页继续读取。
- 直接读取31个当前改动文件，检查授权、暂停恢复、失败阻断、未知结果不重放、迁移保真、审查权限和完成条件。
- 对 TR-1 和 TR-2 分别直接读取真实基线文件，不以 HEAD 或旧反馈代替原文。
- 搜索 `skills` 下 Markdown 的汉字，结果为历史请求／响应、固定值、输入关键词及输出标签等允许例外；该次搜索没有达到匹配上限。补充 YAML 搜索未返回汉字。
- 核对 Memory Hook 的正常和异常输出模板及前版本。模型控制说明已英文化；原有中文异常诊断仍作为接口输出数据保留，没有将其误报为普通操作说明漏译。
- 读取 Memory 后台加载入口，确认 `agent-memory/SKILL.md` 与 recording prompt 会被组合进系统提示，而非仅作为闲置文档。
- 读取 Memory CLI 的 `upgrade` 分支，确认文件输入与程序内 `prepared` 输入仍是实际支持的路径。
- 读取提交保护薄入口，确认其仍引用 `commit-guard` 检查器。
- 完整检查当前 Guard 混合归属文件及并行补丁，未将并行功能归入本任务。
- 抽读未修改的技能与提示模板，检查英文规范没有被解释成用户回复、知识正文或终端标题也必须改为英文。

## 已查阅的作者证据

以下均为本轮读取的作者记录，未冒充独立重跑：

| 证据 | 记录内容与本轮使用范围 |
| --- | --- |
| `language-audit.json` | 完整读取其操作文本清单、例外及脚本比较记录；记录31技能、94份操作文本、32个生产脚本不变和一个模板文字改动脚本。字符扫描不能证明语义保真。 |
| `memory-hook-prompt-check.json`、`prompt-inspection.json` | 记录两处模板之外字节及插值保持、语法检查成功、Hook 未执行。结合直接源码阅读使用，不宣称独立逐字节验证。 |
| `skill-quality.json` | 完整读取32包结果：19 pass、13 warning、0 failure；其中包含范围外的项目本地技能，不能把32包直接称为31个目标技能。 |
| `skill-quality-memory-02.json` | 记录修正后的 Memory 包0 failure、1个体积 warning。 |
| `context-comparison.json` | 完整读取前后体积估算；不当作精确模型分词或行为证据。 |
| `reference-check.json` | 记录91份 Markdown、103个本地链接，失败列表为空；未独立遍历重跑。 |
| `sop-structure.json` | 记录五份 SOP／范本的头部保持和章节检查，以及 Hook 关键语义字段保持。 |
| `example-check.json` | 记录样例语法及 JSON 解析检查、未执行业务样例。 |
| `translation-correction-01.json` | 记录 TR-1 单句修正及前后 SHA；许可含义另外通过原文和当前正文独立核对。 |
| `reviews/round-01.md` 与当前任务相关章节 | 在产物检查后读取旧发现、活动账本和 Result／Review Assessment。未采用作者自评等级作为证据。 |

## 覆盖限制与交接

本轮完整阅读了本任务差异和31个当前改动文件，但没有逐字审计全部94份操作文本、全部未修改脚本、评测夹具或第三方资料。未修改范围以文件发现、定向搜索、作者清单和抽读覆盖；快照清单仅做部分正文及路径覆盖检查，未独立完整校验其密码学身份。

本轮确认 **TR-1 resolved**，新增 **TR-2，需要修正文案**。除该项外，未确认其他符合报告标准的当前问题。未实施修复或改变任务状态；发现核实、证据刷新、账本及后续流程由 interaction owner 处理。