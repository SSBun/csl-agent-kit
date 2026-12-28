---
legacy: true
task_id: separate-public-personal-components
reason: historical
source_sha256: cbec5b61bcedaa87d0477a1df6f4aac1d45cb902609122234e8cbc31f1c22a32
---

# 拆分公共与个人使用组件

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-03 14:54)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/separate-public-personal-components/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/separate-public-personal-components/original.md)

```
# 拆分公共与个人使用组件

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-03 14:54) |
| Kind | Task |

## Target
- [x] T1: 基于当前源码列出公共、个人及可选集成组件的分类与依据
- [x] T2: 展示组件边界、主要耦合点与建议拆分方案，说明证据范围和未决选择

## Scope

用户已明确改为只分析并在会话展示结果。不实施目录、代码、配置、分发或安装变更；仅维护本任务分析记录。

## Decisions

- 公共候选为29个通用技能；venom-cli与yunxiao归个人／组织内部使用。通用但专用的图标、Figma等能力属于公共可选扩展。
- 建议先区分公共核心、公共可选扩展、个人配置；公开源码仓库与私人扩展仓库分开，私人依赖公共，公共不反向依赖私人。
- Task方法论属于公共产品策略；固定语言、模型、链接表现和个人业务配置应从默认行为中分离，不将所有有观点的工作流都视为私人内容。

## Execution Log

- 核对当前31个活动技能、package.json、各宿主manifest、CLI入口、内置Rules、Hooks及Pi扩展。yunxiao依赖知乎One内部域名及MQTT服务，根包还暴露yunxiao可执行入口；classic-level和mqtt在已检查代码中用于该集成。
- package.json将skills与整个pi/extensions纳入公共包；Claude显式列出两个内部业务技能，Codex/Cursor/Pi以skills为发现根。当前没有公共／个人产品配置这一层。
- refresh-tab-title内置固定中文提示、默认deepseek模型且Hook enabled；内置Rules固定本地链接格式和英文写作规范。配置机制可公共复用，预设值属于用户选择。
- csl-context-hooks注册Memory bridge；session_start内调用ensureStarted，agent_settled形成事件并经Hook排队。Memory可作为公共功能，但存在Pi SDK／默认模型耦合，建议独立可选启用；未运行宿主验证。
- git ls-files -z完整统计：项目memory跟踪11个文件，migrations跟踪13269个文件，tasks跟踪3784个文件，另有task-storage.json。npm白名单不包含这些目录不等于Git仓库不含；未审阅全部内容、未进行密钥扫描或历史审计，不能判定具体泄露。

## Task Summary

仅完成公共与个人组件边界的源码分析。将向用户展示全量技能分组、运行时归属、分发耦合与建议架构；未执行拆分或改变产品文件。保留已停用技能的deprecated状态。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 只分析必要入口，优先建议双仓与可选模块，不创建通用插件平台或实施代码。 | 没有额外产品改动。 |
| 稳定性 | A | 结论绑定manifest、CLI、Hook、Memory实际静态路径与git跟踪统计；区分候选能力、默认加载和运行观察。 | 未验证干净机器安装、宿主行为或遍历所有源码；不声称已满足公开发布条件。 |
| 完整性 | S | 覆盖技能、规则与预设、运行时、分发依赖、仓库内容及个人使用保留方式，符合只分析的修订请求。 | 具体公共产品定位及是否独立发布Memory仍是未来实施前的产品选择。 |

## Result

- T1: 已依据31个活动技能及分发入口分类：29个通用候选、2个个人／组织内部技能；并分析规则、Hook、运行时和数据边界。
- T2: 分析记录包含公开核心、可选扩展、私人配置与双仓建议，区分安装包白名单和Git仓库内容，披露静态分析及未审计范围。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 只读分析，未修改请求交付相关产品文件，仅维护任务记录。
- Snapshot: 只读源码分析：当前技能清单、package.json、插件manifest、bin CLI、内置Rules与Hooks、Pi Memory调用链及Git跟踪统计；见Execution Log
- Evidence: Execution Log列出实际读取入口、内部域名与根包耦合、默认语言模型和数据跟踪统计，Self Assessment记录覆盖限制。
- Task fingerprint: 27f14d80c890aaff38021c27657f81514e60b5bbcfb577b50473b3b76b8f6d0f

## Verification

- Passed: 交叉核对源码中技能及运行时分类，git ls-files -z完整统计核实项目数据被跟踪；建议明确标为未来方案，未声称已经拆分、干净安装通过或无敏感信息。
```

## 范围

```
用户已明确改为只分析并在会话展示结果。不实施目录、代码、配置、分发或安装变更；仅维护本任务分析记录。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "基于当前源码列出公共、个人及可选集成组件的分类与依据"
  },
  {
    "id": "t2",
    "description": "展示组件边界、主要耦合点与建议拆分方案，说明证据范围和未决选择"
  }
]
```
