# SOP 编写与维护

创建或学习更新 SOP 前，读取本指南。查找优先级、目录和确认行为遵循 [Skill 入口](../SKILL.md)，不在此重复定义。

## 核心概念

- **Process SOP**：描述有稳定顺序的执行流程，包括确认点、异常处理和完成条件。
- **Rule SOP**：描述判断、设计、审查或命名规则，包括检查顺序、权衡、冲突处理和完成检查。
- **读取与写入作用域**：读取时选用同名的最高优先级版本；写入时按知识归属选择可写作用域。两者不一定相同，必要时创建同名覆盖并保留适用的基础规则。

## 文件规范

每个 SOP 必须以 YAML frontmatter 开头，至少包含：

```yaml
---
name: deploy-production
description: Deploy the production service safely.
when_to_use: Use when deploying the production service or investigating production deploy failures.
---
```

Use kebab-case for `name`. Write the required metadata in English. Keep `description` short. Use one sentence in `when_to_use` to specify when the SOP applies. This field guides automatic selection and appears in summaries.

按需使用可选字段：

```yaml
version: 1.0
update_date: 2026-07-08
do_not_use_when:
  - Use another SOP when uploading releases or publishing remote artifacts.
globs:
  - "**/*.swift"
aliases:
  - production rollout
  - 生产环境发布
alwaysApply: false
```

`do_not_use_when` 用于排除相邻但不适用的请求；匹配时的处理遵循入口规则。

## 路由字段写作

Automatic candidates use keywords from `name`, `when_to_use`, and `globs`. In Pi, explicit `sop_search` queries also match description phrases and optional `aliases`. Use aliases for short, distinct terms that users search for, including terms in other languages.

- 使用具体且可区分的产品、组件、技术、格式或平台名称。
- 优先使用用户实际会输入的词。精确 `name` 匹配得分最高，连字符分隔的名称单词也可参与匹配。
- 不依赖 `use`、`when`、`project`、`file`、`build`、`用于` 等通用词；它们可能被过滤或获得较低分数。
- 排除条件应直接包含相邻 SOP 的区分词，使重叠请求能触发排除评分。
- 在自然的一句话中描述触发条件，不堆砌关键词。
- When the scope changes, update the routing fields and remove aliases that no longer apply.

## 正文与维护检查的边界

SOP 正文面向执行该领域任务的人。保留领域流程、判断规则、异常处理、相关参考及领域验收条件。其完成清单用于判断领域任务是否完成，例如组件设计 SOP 检查布局、交互和无障碍。

本指南的文件规范、路由检查和文档维护完成条件由编写者执行，不作为章节或清单复制到每份 SOP。不要添加通用的“本 SOP 维护完成标准”，也不要把 frontmatter 校验、嵌套发现、SOP 存储目录、配置同步或备份命令混入领域验收。参考图及参数来源在对应正文说明即可。

维护要求仍然有效：编写者须按适用规则检查引用、发现和存储同步，并在任务记录或交付说明中记录结果与限制。正文不重复这些要求，不等于省略维护操作。

只有当上述操作本身属于该 SOP 的主题时才保留，例如备份 SOP 中的备份命令、SOP 编写指南中的 frontmatter 规范。判断依据是执行该领域任务是否需要该内容，而不是所有 SOP 维护时是否都会用到它。

## 创建

1. 从用户请求和已知上下文确定 `name`、`description`、`when_to_use`、存储作用域、适用范围、流程或规则、异常处理及参考资料。项目专用内容归项目作用域，跨项目内容归用户作用域。
2. 必需的名称、触发场景或作用域仍无法确定时，按入口链接的确认协议处理。`confirm` 下询问缺失信息；SOLO 下依据证据解决范围内的操作选择，缺失必要事实或权限时报告具体阻塞，不猜测。
3. 选择 Process 或 Rule，读取对应的 [流程示例](process-sop-example.md) 或 [规则示例](rule-sop-example.md)。仅参考结构与质量，不复制无关领域事实。
4. 编写领域正文及领域完成条件，再由编写者检查下方文档维护完成条件；两者不得混写。创建所需目录，文件命名为 `<name>.md`，写入所选作用域。除非用户明确要求修改包，不写内置 SOP。

## 学习更新

1. 仅提取可复用的操作错误、遗漏、用户纠正、审查发现或判断规则，不记录一次性偏好。
2. 先确定归属作用域，再按入口的优先级查找匹配 SOP。目标可写作用域已有匹配项时直接更新；匹配项属于其他作用域时，在目标作用域创建或更新同名覆盖，并保留适用的基础规则。无匹配项时按创建流程新增。
3. 将经验直接整合进相关规则或步骤，不新建独立 `Lessons` 章节。适用范围变化时同步更新匹配字段。
4. 项目更新在当前工作区可用；用户级更新在下次会话启动摘要中出现。读取完整 SOP 时使用最新文件，不能将旧摘要当作最新正文。

## 文档维护完成条件（供编写者检查）

以下检查由维护流程执行，不作为目标 SOP 的通用章节或验收项复制。

- [ ] 必需 frontmatter 字段有效，名称清晰，描述简短，触发场景具体。
- [ ] 必要时设置排除条件，避免与相邻 SOP 重叠。
- [ ] 正文明确范围与不适用范围。
- [ ] 正文及领域完成清单没有混入通用 SOP 编写、发现或同步要求；主题确实需要的例外已明确。
- [ ] Process 包含可执行步骤、确认点、具体异常处理和完成条件。
- [ ] Rule 包含使用顺序、规则组、冲突处理和完成检查。
- [ ] 破坏性、远程、发布、删除或覆盖动作的确认点遵循共享确认协议，不因改写丢失必要检查。
- [ ] 异常处理说明具体行动，不仅写“询问用户”。
- [ ] 完成条件使用复选列表；参考链接和保存位置有效。
- [ ] 更新作用域正确，未改变未授权的其他版本，也未丢失适用的基础规则。
