---
schema: csl-memory-index/v4
formatVersion: 5
scope: project
generation: 0f06ebf6dd609a4d9de391a5527a77de0411e470deb61ed3ad4fd789c7ff5838
count: 10
entries: entries
---

# 项目记忆索引

索引只描述当前知识。先定位主题，再读取正文及适用条件；覆盖不足时搜索全部当前正文。写入前重新读取文件hash；索引过期时以entries中的实际文件为准。

## [提交保护与命令检测](entries/commit-protection.md)

commit-guard的暂存内容检查、Git命令检查范围、Shell检测、宿主执行边界和审查说明清理条件。

sha256: 32295fed3bdfb655b5bf708a4c2f7d14d2f35f420bd5dba4c3e180d8875336ca

## [项目基础信息](entries/context.md)

项目定位、组件职责、命名、语言、README 展示偏好及本机数据边界；专题细节按当前索引读取。

sha256: a98f51e1dcde032e1b973d5a49280ee67f994e474437225bcbf00b8e88c89afc

## [宿主与自动化](entries/hosts-and-automation.md)

宿主Hook接入、持久规则注入、信任及设置解析；区分安装、配置、实际加载与运行效果。

sha256: 0a805c4b512b285d11e0deeb5d088fda8457aa7d00efa24230cb66c8abd19121

## [交互与使用体验](entries/interaction-and-experience.md)

Pi与Memory界面的导航、标题、状态和展示偏好；覆盖CLI人类输出、Guard状态栏与原生聊天浮窗及近期上下文需求，不承载后台调度规则。

sha256: e15c16a22a5f15d2b2e5853b4f1bc044312f19574163cb144ec15908f048f8db

## [记忆组织与检索](entries/knowledge-and-recall.md)

宽主题case组织、知识准入与当前正文检索；只保存当前知识，不保留来源、审查、历史或恢复副本。

sha256: 930dbed73cf5315cbd9f067e588140355eb193bd4178a74e4eb807238b7eea49

## [通用经验](entries/lessons.md)

跨任务复用的质量检查、格式变更、证据判断、协作及Pi异常处理要求；提交保护细节见提交保护与命令检测主题。

sha256: 48a8b857a4b086883323a769de353efb5d026796bc26b33d859f6099c234be5c

## [运行与数据管理](entries/runtime-and-data.md)

后台调度、队列恢复、存储身份和迁移；覆盖并发、数据保真、服务升级及本机访问边界。

sha256: b56419714c385b6d182ed411d0b4d2ddb039175c30a4ceb9bb1f7cea77f04d83

## [技能与流程生态](entries/skills-and-procedures.md)

Skill与SOP的组织、发现、导入、分发及编写原则；包括项目理解工具的职责边界与DDD指导方法的设计侧重点。

sha256: b5f5ec0843a7f9a6c223edd600e1449e6ea86ab40df4f11f77405ce3ed4b5aa8

## [任务与协作](entries/tasks-and-collaboration.md)

Task、Plan、Queue与长期Topic的职责、目标及安全确认表达、证据失效和协作审查；界面展示归交互主题。

sha256: 789d825bb4743b7e1377810437b0a0490aa1247bfbbaa5be019710bae80c6b4c

## [近期上下文](entries/temp.md)

最近7个UTC自然日的用户意图与必要背景；不是执行授权。

sha256: 6090db0f87ec8d077a59e6ea17d55bb20b1d6d23e62a7f04b125360458f998cb
