---
legacy: true
task_id: create-agent-guard-skill
reason: historical
source_sha256: 223e89903455ffd959fb08162af09bee1440d37a740a20803dcd74201717247b
---

# 新增 Agent Guard 自然语言技能入口

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 18:08)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/create-agent-guard-skill/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/create-agent-guard-skill/original.md)

```
# 新增 Agent Guard 自然语言技能入口

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 18:08) |
| Artifacts | [Artifacts](../artifacts/create-agent-guard-skill/) |
| Kind | Task |

## Scope

新增自然语言部署和管理 Guard 的 Skill，以及必要的发现清单和用户说明。复用当前 Pi 的 `guard_manage`，不修改 Guard 运行时、权限、生命周期或既有业务任务；不为本次验证在真实工作会话部署 Guard。最终交付范围不含由并行工作重写的 README，使用说明统一放在 Pi Guard 指南。

## Target
- [x] T1: 提供可被发现和加载的 agent-guard Skill，用户以自然语言要求部署 Guard 后，主 Agent 可收集必要信息并通过现有工具创建、核验和说明 Guard，无需用户输入 /guard 命令。
- [x] T2: Skill 支持通过自然语言查看、修改计划或职责、暂停、恢复和停止 Guard，将目标、职责、完成条件及计划映射到当前 guard_manage 契约。
- [x] T3: Skill 清楚说明当前 Guard 的实际执行方式、生命周期、授权和未知结果保护；工具不可用时不伪造部署、不自动启动替代守护进程或扩大权限。
- [x] T4: 必要的技能发现、分发和用户说明同步，新增技能通过本仓库的质量检查，并提供能直接对 Agent 说的使用示例。

## Plan

1. 核对现有工具参数、状态和技能发现／分发入口。
2. 新增简短 Skill，按需加载完整工具契约，补充自然语言使用示例。
3. 更新必要清单和文档，运行技能质量、实际发现、打包和链接检查。
4. 对照原始请求自查，记录证据及限制，完成分级和最终验证。

## Decisions

- 用户已明确要求新增 Skill 并让 Agent 代为调用管理工具。本次直接完成该入口，不要求用户再输入 Guard 管理命令。
- 当前 Guard 的五个工具仅用于监督绑定的主会话。实际业务由已有授权的主会话执行；Skill 不把 Guard 描述为通用后台执行器。
- 工具不可用时说明当前宿主与完整 Pi 包的依赖，不自动安装或启动替代进程。创建后必须检查返回的真实 ID 与状态，初始化回执不能作为健康运行证明。
- 保留工作区所有既有未提交修改。仅为新包运行 `skill-quality` 和非测试检查；不运行 `npm run check`，因其会执行项目测试。

## Execution Log

### 001 — 入口和能力核对

已追踪 `csl-guard.ts` 的 `guard_manage` 注册与调用分派，以及 bridge 的创建、状态摘要和控制入口。工具接受 JSON 字符串配置，绑定当前持久 Pi 会话；创建立即返回 starting，实际状态需另行 inspect。Pi 和 Codex／Cursor 递归发现技能，Claude 使用显式清单，需要新增对应条目。

### 002 — 技能落地与检查

已新增 `skills/meta/agent-guard/` 的短入口、按需工具契约和 21 个路由示例，并只向 Claude 清单追加新技能条目。README 与 Guard 指南增加自然语言创建和后续管理示例。契约核对确认 configure 仅支持 role、goal、responsibilities、completionCriteria，名称及 hooks 仅在创建时设置；创建、未知结果和暂停恢复均保持现有保护。

技能质量检查通过，0 失败、0 警告。Pi SDK 1.8.0 的实际技能加载器唯一发现新技能，能将其放入模型可见提示且无该技能诊断。npm 打包预览包含全部三个技能文件和既有 Guard 运行时；四份 Markdown 的 59 个本地链接有效，两个创建示例 JSON 可解析，计划被生产归一化器接受。证据保存于本任务 evidence/verification.json。未运行测试、模型行为回放、真实 Guard 部署、安装或发布；路由示例只做结构检查。

### 003 — 并行 README 改写与最终范围

终态分级前检测到 README 内容漂移，原快照核验拒绝通过，未写入分级或完成状态。复查确认 README 已被并行工作整体改为英文且覆盖了本次入口。保留该并行产物，将 README 从本任务最终改动与证据范围移除；这不改变新增 Skill 和自然语言管理的用户目标。原日志 002 的 README 改动、四份文档／59 链接观测仅对应当时版本，不能用于最终结论。

最终说明位于 pi/GUARDS.md。重新解析该指南、Skill 和工具契约三份 Markdown，三条本地链接全部有效；已更新 verification.json 的最终范围。其余技能、工具契约、清单、发现与打包观察保持有效，最终快照同时固定相关运行时和发现入口的只读依赖。

## Task Summary

**Agent Guard 技能**：[技能包](../../../skills/meta/agent-guard/)增加自然语言部署与管理入口，并按实际工具契约说明参数映射、去重、运行核验、授权、生命周期和故障处理。

**Claude 技能发现**：[插件清单](../../../.claude-plugin/)新增 agent-guard 的显式路径；保留清单中原有的其他未提交变化。

**用户说明**：[Pi 文档](../../../pi/)增加创建、查看、修改、暂停、恢复、停止和打开窗口的对话示例，保留原有命令说明。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性（Simplicity） | S | 复用既有 guard_manage，只新增一个短技能入口、按需契约和示例；未增加依赖、运行时、适配层或脚本。见 Task Summary 与 T1/T2。 | 契约需在现有工具变更时同步；这是入口文档的必要维护，没有已知多余实现。 |
| 稳定性（Stability） | A | 真实 Pi SDK 发现通过；创建 JSON 与计划通过解析及生产校验；对照当前分派、控制和 daemon 核对配置与失败路径，保留授权、中止和未知结果保护。见 T1–T4 与 verification.json。 | 未运行模型行为回放或真实部署，不能保证每个模型都会自动选技并严格按说明调用；本次未修改运行时，差异限于技能说明、发现条目和文档。 |
| 完整性（Completeness） | A | 自然语言部署和管理、完整参数契约、发现清单、分发包及使用示例均已交付；技能质量与链接检查通过，四项 Target 均有当前证据。 | 当前会话未重载，也未安装／发布；使用须加载本地更新并具备现有 Pi 工具。未将跨宿主通用作业执行列为已实现能力。 |

## Result

- T1: 新增 skills/meta/agent-guard/SKILL.md；Pi SDK 1.8.0 的 loadSkillsFromDir 实际唯一发现该技能，formatSkillsForPrompt 将其公开给模型，无新技能诊断。入口明确由 Agent 收集目标并直接调用 guard_manage，不要求用户输入命令。证据：artifacts/create-agent-guard-skill/evidence/verification.json；未运行模型自然语言回放。
- T2: Skill 与 references/tool-contract.md 完整映射 list/create/inspect/schedule/configure/pause/resume/stop/delete/open；对照扩展 manage、bridge.control、daemon.handle 核验真实字段和返回状态。两个创建 JSON 及内层 config 可解析，示例计划被生产 normalize/next 接受；修改职责使用现有四个受支持字段。
- T3: 工具契约说明当前会话绑定、主会话执行实际业务、生命周期、初始化核验、缺失工具停止、用户显式恢复、未知结果不重放及不借新实例绕过保护；对照当前 bridge/daemon 数据流与角色提示自查。未修改或调用 Guard 运行时，未在真实工作会话启用监督。
- T4: Claude 清单唯一新增技能路径；Pi/Codex/Cursor 原有递归入口覆盖新包。npm pack --dry-run --ignore-scripts --json 包含三个新技能文件及 Guard 运行时。Skill Quality 0失败0警告，21个路由夹具通过结构校验。最终三份 Markdown 的3条本地链接全部有效，pi/GUARDS.md 提供完整自然语言示例；并行重写的 README 已排除，旧相关证据失效。未安装、发布或运行测试。
- Review gate: Skipped — 当前 R1 的四项具体依据、最终范围、自查与限制已记录；无显式或既有独立审查义务。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 既有 Guard 工具的技能说明入口与单一发现条目；运行时、权限和核心流程均未修改。README 并行改写已排除并刷新当前证据。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/create-agent-guard-skill/evidence/0270d630da52656d9b450eb604ecd171c9a13a690df9e3ce86062709b4df42d2.json#0270d630da52656d9b450eb604ecd171c9a13a690df9e3ce86062709b4df42d2
- Evidence: .csl-agent-kit/tasks/artifacts/create-agent-guard-skill/evidence/verification.json 与当前 Result/Self Assessment
- Result clarity: 交付为可发现的 agent-guard 技能，将自然语言请求映射到现有 guard_manage；实际执行方式、生命周期及支持边界已固定，没有待决业务需求。
- Bounded impact: 仅新增一个技能包、Claude 一个发现条目及 Pi 指南说明；Pi/Codex/Cursor 复用原递归发现。直接消费者、配置字段与失败路径均已追踪；相关只读依赖已固定。
- Low risk: 无新执行工具、系统配置、认证、后台服务或权限变化；既有工具绑定当前会话，指导保留用户授权、中止、恢复和未知投递保护。文本与发现条目可修正，未发现高后果改动。
- Sufficient verification: 质量0失败0警告；真实Pi SDK发现并公开给模型；包预览包含三个技能文件及运行时；最终3条本地链接、两个创建JSON和生产计划校验通过。模型行为未实跑，结论限于技能交付、发现和契约一致性。
- Task fingerprint: 9a83a4bd06824e7b25cbe7347b22e9a25d45f4fb06ef6114223ef20b45629062

## Verification

- Passed: 当前14文件快照（含全部实际改动、证据与直接依赖）核验通过；最终差异无空白错误。复核每项Target和三维自评仍与当前内容一致；质量、实际发现、分发预览、参数示例和本地链接证据有效。未运行测试、模型回放或真实部署；README并行改写不在交付范围。
```

## 范围

```
新增自然语言部署和管理 Guard 的 Skill，以及必要的发现清单和用户说明。复用当前 Pi 的 `guard_manage`，不修改 Guard 运行时、权限、生命周期或既有业务任务；不为本次验证在真实工作会话部署 Guard。最终交付范围不含由并行工作重写的 README，使用说明统一放在 Pi Guard 指南。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "提供可被发现和加载的 agent-guard Skill，用户以自然语言要求部署 Guard 后，主 Agent 可收集必要信息并通过现有工具创建、核验和说明 Guard，无需用户输入 /guard 命令。"
  },
  {
    "id": "t2",
    "description": "Skill 支持通过自然语言查看、修改计划或职责、暂停、恢复和停止 Guard，将目标、职责、完成条件及计划映射到当前 guard_manage 契约。"
  },
  {
    "id": "t3",
    "description": "Skill 清楚说明当前 Guard 的实际执行方式、生命周期、授权和未知结果保护；工具不可用时不伪造部署、不自动启动替代守护进程或扩大权限。"
  },
  {
    "id": "t4",
    "description": "必要的技能发现、分发和用户说明同步，新增技能通过本仓库的质量检查，并提供能直接对 Agent 说的使用示例。"
  }
]
```
