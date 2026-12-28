---
legacy: true
task_id: slim-session-workflow-contract
reason: historical
source_sha256: 84c71988a35768164d9bf7ea900e9d8e845171ad31055895a20b51ed5f58c83a
---

# 精简会话工作流契约的 HTML 实施方案

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 14:55)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/slim-session-workflow-contract/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/slim-session-workflow-contract/original.md)

```
# 精简会话工作流契约的 HTML 实施方案

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 14:55) |
| Artifacts | [Artifacts](../artifacts/slim-session-workflow-contract/) |
| Kind | Plan |

## Target
- [x] T1: 精简会话常驻注入，逐字保留原契约的全部概念与约束，并从实际工作流入口按阶段读取迁移的内容
- [x] T2: 用一个可独立打开的 HTML 说明方案并展示每个拟改文件的完整差异

## Scope

按已确认的单文件 HTML 方案实施八份差异，保持 HTML 中的差异可对照实际源码。原契约的所有原文区块逐字保留，现有授权、存储和审查规则维持原语义。长期记忆接入属于独立任务。

## Decisions

逐字保留原契约的全部标题与正文区块。启动契约保留开头、流程顺序、路由、`Execution Evidence` 和契约边界。其余原文分别移入任务入口、工程判断和任务完成指导。运行时模式提示与现有权威协议沿用当前实现。

拟修改启动契约、执行/规划/Queue 的读取入口、一份路由与规则检查，并新增三个共享指导文件。完整差异与原文逐节对应见 [HTML 实施方案](../artifacts/slim-session-workflow-contract/specs/contract-optimization.html)。

## Plan

1. 对照工作区当前版本重核八份补丁，逐节比较原文并确认实际入口加载对应指导。核实安装产物可访问新增引用。
2. 应用确认过的差异。核对正常模式、异常回退及实际注入文本，验证变更的 Skill 包。
3. 在实际宿主验证路由、纯探索、目标确认、SOLO、暂停、独立反馈及 R2 阻塞场景。跨宿主工作流契约改动按 R2 处理，实施会话需能派发新鲜只读 Reviewer。依据实际适用范围运行授权检查。

## Execution Log

### 001 — 形成单页方案和完整差异

以 Git 基线 `1952a46` 上四个相关文件的当前版本生成完整差异。拟将契约正文由 162 行缩至 46 行，约 751 个英文词。HTML 中嵌入的四份补丁可从页面提取，`git apply --check` 通过；隔离应用后文件内容匹配，三份 JavaScript 文件通过语法检查。

隔离调用注入脚本验证默认 confirm、有效 SOLO、输入无效和配置错误四条路径。默认 confirm 的该 Hook 输出由 19,781 降至 5,526 字节，SOLO 由 20,450 降至 5,522 字节。上述数字为实际脚本文本大小，宿主新会话行为仍需在实施阶段核验。本次未运行单元测试或项目测试套件。

### 002 — 明确提示词归属和应用时机

在同一 HTML 增加规则位置与触发表。将最小改动范围和当前差异核对明确写入 `Execute with evidence` 提案，并引用目标展示规范处理适用的确认和安全提示。通用聊天规则仍由 Agent Rules 提供。重新从 HTML 提取并校验四份差异，在隔离副本核对注入路径。第 001 项的提案测量更新为 46 行、约 758 个英文词，默认 confirm 注入 5,589 字节，SOLO 注入 5,585 字节。

### 003 — 补回工程判断原则并逐节对照

上一版压缩遗漏了选方案前梳理决定事实、重要约束和因果路径等具体要求。更新后的 HTML 差异把 Engineering Judgment、Simplicity First、Surgical Changes 和 Execution Evidence 明确保留在启动契约中。原章节逐项对应到新位置或现有权威规范。新增会话行为验证、强制审查和证据失效的核对仍属实施阶段。

调整后的提案正文为 56 行、约 931 个英文词。隔离环境的默认 confirm 输出为 6,824 字节，SOLO 为 6,820 字节，分别较原始输出减少约 66% 和 67%。从页面重新提取的四份差异通过 `git apply --check`，其余三份差异与前版一致。隔离注入保留两种正常模式及两条确认回退路径。未运行项目测试套件。

### 004 — 改为原文迁移并重核全部内容

用户明确要求保留全部原有概念。新版按区块搬移，替代前三项记录的措辞压缩方案。原契约 16 个区块、共 60 个段落逐字保留在启动契约和三个新指导文件中。执行、规划和 Queue 的实际入口增加按阶段读取，原有 `Execution Evidence` 使用方仍从启动契约使用该节。

新版 HTML 收录八份完整差异。默认 confirm 注入从 19,781 降至 5,993 字节，SOLO 从 20,450 降至 6,662 字节，运行时模式附加段逐字一致。原始 162 行启动契约缩至 54 行。隔离验证涵盖原文逐字匹配、补丁应用、引用路径、语法检查及两条正常模式和两条回退。未运行项目测试套件，安装产物与新会话行为仍需在实施阶段核验。

### 005 — 确认实施范围

用户确认按已审阅的 HTML 方案实施，并保留全部 16 个原文区块、现有授权、存储和审查规则。重构前本地提交为 `5a55c32`。当前会话工具中未发现能启动新鲜只读 Reviewer 的入口。先完成授权范围内的实现与独立可执行的检查，保留强制审查要求。

### 006 — 应用方案并核对产物

应用 HTML 内八份补丁。相对 `5a55c32` 逐字核对全部 16 个原文区块，每个恰好保留一份。三个 Skill 读取入口、Markdown 引用及锚点有效。HTML 内八份差异通过反向适用检查。`npm pack --dry-run --json --ignore-scripts` 的发布清单含八个必要 Hook、契约与 Skill 资源。修改后的检查文件通过 `node --check`，`git diff --check` 通过。

用隔离配置执行原版和新版 Hook。默认 confirm 文本从 19,781 降至 5,993 字节，全局 SOLO 从 20,450 降至 6,662 字节。两种正常模式、非法 Hook 输入和非法配置的模式附加段逐字一致。四个 Skill 的 `skill-quality` 无失败，四个初始上下文预算警告均为基线已有类别。执行、规划和 Queue 新增引用使其估算分别从 1,808 增到 1,936、1,431 增到 1,497 和 1,943 增到 2,042，agent-hooks 保持 1,926。未执行项目测试套件，未在新宿主会话观察模型实际遵循情况。

### 007 — 保留独立审查门禁

跨宿主常驻契约改为分阶段加载会影响授权和完成门禁的提示可见性。当前 Pi 会话无实际新鲜只读子代理派发入口，MCP 工具目录也无匹配能力。源码和主 Agent 自检结论已具备，独立审查及其后的最终核验仍待执行。

## Task Summary

**会话契约** [agent-hooks](../../../skills/meta/agent-hooks) 将会话启动注入的契约正文缩至 54 行，保留任务路由和 `Execution Evidence`。

**Task 共享指导** [task-core-lib](../../../skills/meta/task-core-lib) 新增入口、工程判断和完成指导文件，逐字承载移出的章节。

**工作流入口** [task-execute](../../../skills/meta/task-execute)、[task-plan](../../../skills/meta/task-plan) 和 [task-queue](../../../skills/meta/task-queue) 在适用步骤明确读取对应指导。

**结构检查** [tests](../../../tests) 将路由、工程判断和完成规则断言对准规则所在的文档，并覆盖三个 Skill 的引用。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | A | 八份差异复用现有共享协议目录和各 Skill 阅读步骤，无需修改 Hook 脚本或模式解析。 | 保留原文与现有权威协议之间的重叠，适用阶段读取所需信息。 |
| 稳定性 | B | 16 个原文区块逐字匹配，相关链接、发布清单及四条模式输出均已核验。 | 未观察真实新宿主会话对分段加载的遵循，当前会话无法完成独立审查。 |
| 完整性 | A | HTML 八份差异与实际源码对照成立，三种工作流具备指向迁移章节的明确入口。 | 终结门禁需等待强制审查与其后的最终核验。 |

## Block

- Reason: 跨宿主契约重构属于 R2。当前 Pi 会话没有可派发新鲜只读 Reviewer 的工具，未能启动强制独立审查。实现和自检已保存。
- Unblock when: 会话具有实际新鲜上下文和只读工具限制的 Reviewer 派发入口，且 Reviewer 能读取当前任务及固定源码快照。恢复后核验快照、完成独立审查与最终验证。

## Result

- T1: 相对 5a55c32 核对，原文 16 区逐字保留一次，三个 Skill 按阶段引用新文件，发布清单包含相关资源。隔离执行 Hook 确认 162→54 行，默认模式 19,781→5,993 字节，四种模式及回退的附加段一致。四个 Skill 质量检查无失败。真实宿主模型遵循及独立审查仍待核验。
- T2: 自包含 HTML 已提交于 5a55c32 前置基线。从页面提取的八份完整差异在已修改工作区通过 git apply --reverse --check，逐节对照覆盖 16 个原文区块。
- Review gate: Required — R2。当前会话尚无新鲜只读 Reviewer 派发入口。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨宿主启动契约由常驻文本改为分阶段读取，入口授权、审查及完成门禁的可见性受影响，需新鲜只读独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/slim-session-workflow-contract/evidence/44db8c3c302396a4f24371b6d7e63307bc96edef144a2933b712b4217ff9ed07.json#44db8c3c302396a4f24371b6d7e63307bc96edef144a2933b712b4217ff9ed07
- Evidence: Result T1/T2 与 Execution Log 006，包含原文匹配、引用路径、HTML 差异、发布清单、四条 Hook 输出和 Skill Quality 结果。
- Task fingerprint: e7f2a787ae306e115beec444033abc20a1b201fb58e967e73dd61c1c5e79f762
```

## 范围

```
按已确认的单文件 HTML 方案实施八份差异，保持 HTML 中的差异可对照实际源码。原契约的所有原文区块逐字保留，现有授权、存储和审查规则维持原语义。长期记忆接入属于独立任务。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "精简会话常驻注入，逐字保留原契约的全部概念与约束，并从实际工作流入口按阶段读取迁移的内容"
  },
  {
    "id": "t2",
    "description": "用一个可独立打开的 HTML 说明方案并展示每个拟改文件的完整差异"
  }
]
```
