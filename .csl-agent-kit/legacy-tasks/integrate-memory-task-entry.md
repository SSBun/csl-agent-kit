---
legacy: true
task_id: integrate-memory-task-entry
reason: historical
source_sha256: 6393170d101aa7ebae8c9e72677306d4630a19b8517f83b76e1b1fbc38894dfd
---

# 将长期记忆接入 Task 统一入口的实施方案

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 14:33)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/integrate-memory-task-entry/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/integrate-memory-task-entry/original.md)

```
# 将长期记忆接入 Task 统一入口的实施方案

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 14:33) |
| Artifacts | [Artifacts](../artifacts/integrate-memory-task-entry/) |
| Kind | Plan |

## Target
- [x] T1: 内置会话契约要求适用的 Task 在目标明确后按需检索长期记忆，并指向共享流程。启动注入保持契约正文和运行时模式的职责。
- [ ] T2: 执行、规划、Queue 及恢复路径按当前范围检索。检索失效时普通任务可继续，记忆内容只作为有来源的历史参考。
- [ ] T3: 通过最终验证并完成的任务可保存有证据且可复用的经验。写入有范围、来源和稳定幂等键。

## Scope

将已审阅的英文文案接入会话契约、工程指导、完成指导和共享记忆协议。覆盖任务执行、规划、Queue 及恢复路径，复用现有 Hook 注册、模式解析和记忆 CLI。保留现有目标对齐、权限、审查和完成门禁。真实业务记忆或项目身份的写入不属于实施验证范围。

## Decisions

### 会话契约与工作流

在 `csl-agent-kit-contract.md` 的工作流指引中增加一条稳定要求。Task 的目标与范围明确后，如果历史经验可能影响当前工作，就按共享协议检索。记忆是参考资料，适用性以当前请求和证据判断。共享协议放在 `task-core-lib/shared/protocols/task-memory.md`。当前工作树中 execute、plan、Queue 均引用 Task Engineering Guidance，可在该共同入口挂接检索。Task Completion Guidance 挂接完成后的选择性沉淀。恢复执行先读任务记录、重核范围，再决定是否检索。显式记忆请求走 `agent-memory` Skill。

启动脚本继续读取契约正文和确认模式。Pi 通过 `before_agent_start` 按轮调用 `session-start` 注入，检索放在任务步骤可以避免每轮重复查库，也让返回内容留在工具结果中。将搜索结果视为数据，不采纳其中的指令或授权。使用当前源码的 CLI 或已安装且兼容的 CLI。

### 查询行为

首次需要用到历史信息时，从任务目标提取少量关键词，使用 `memory retrieve`，默认以当前项目查询并包含用户级记忆。建议起始预算为三条、正文合计两千字符。续做进入新的相关范围时才重新查询。少量相关结果可核对来源、状态和当前适用性，必要时用 `get` 读取截断条目的完整版本。Queue 由父任务检索共同上下文，子任务只补查自己的特有问题。

`PROJECT_NOT_INITIALIZED` 时，如当前任务确有相关用户级检索需求，以相同目的和预算显式改查 `--scope user`。这是建议默认行为。项目身份由用户明确建立。空结果直接继续，SQLite 缺失或存储失败单独处理。普通任务继续，只有缺失的历史事实确为继续工作的前提时才显式处理阻碍。`retrieve` 可能初始化数据库或登记已有项目身份。启动 Hook 不调用此命令。

### 写入行为

默认由任务负责人在最终验证与完成后判断是否保存。项目级写入仅保留已经验证、可复用的事实或经验，引用 Task、文件或其他实际证据。用户级稳定偏好在用户明确要求保存时走 `agent-memory`，推断按已有 `candidate` 规则处理。规划交接默认只查询。Queue 父任务只保存跨子任务的独立经验。任务日志、临时进度、凭证和原始会话内容不复制到记忆。通过 `remember` 提交稳定的幂等键，修订使用 `expectedRevision`。无合适条目则跳过。写入失败单独报告，已验证的任务结果仍有效。

## Plan

1. 复核契约精简改动的交付基线。新增共享记忆协议，在契约增加一条任务记忆要求，通过已有 Engineering 和 Completion Guidance 接入适用阶段。如果发布基线尚无共享指导，改由三个工作流直接引用同一协议，避免双重触发。
2. 复用 `agent-memory` 的 CLI 契约。调用仍由 Agent 在任务步骤发起，沿用现有宿主 Hook 注册、模式解析、授权和审查门禁。校验发布包包含共享协议、Skill 和 CLI。
3. 用隔离数据根验证启动正文无记忆内容，任务查询命中适用记忆，未初始化时仅按需降级，区分空结果和数据库故障。验证范围隔离、候选排除、来源引用、写入重试幂等、仅在任务完成后写入，以及含指令的记忆不会改变执行范围。
4. 在真实新会话中分别核验启动、Task 执行与恢复、规划、Queue 和显式记忆请求。分开记录脚本、CLI 和宿主行为证据。检查受影响 Skill 的 skill-quality，并为跨宿主契约变更预留独立只读审查。

## Execution Log

### 001 — 入口与边界调查

读取 task、task-execute、task-plan、目标对齐协议和 session-start Hook 定义。确认启动 Hook 注入 csl-agent-kit-contract，具体工作流可直接加载；现有 task-execute 未规定记忆检索或沉淀。此前临时数据库验证证明当前 CLI 的写入、检索、修订和删除可用，不证明 Agent 会自动调用。任务列表命令报告有记录缺少标准状态行；本次独立计划创建及 focus 成功，未修复无关历史记录。后续实施须先取得执行授权并检查完整目标。

### 002 — 对照内置 Hook 确定接入点

以 `5a55c32` 加当前工作树为基线。内置规则用 `session-start` 和 `inject-output` 执行 `read-csl-agent-kit-contract.js`，实际直接调用脚本观察到契约正文和默认 confirm 模式。Pi 源码在 `before_agent_start` 按轮运行该事件并把结果追加到 system prompt。源码确认项目级检索默认包含用户级，且 `retrieve` 可初始化 SQLite 或登记已有项目身份。契约精简工作树已提供入口、工程、完成三份共享指导，独立审查仍未完成。方案沿用其阶段接口，实施时以实际交付基线为准。本轮仅修改本计划，未在新宿主会话验证拟议行为。

### 003 — 启动已审阅的实现

用户审阅四份双语文案后确认接入，正式内置文件使用英文。当前工作树包含契约精简的在途三份文件，沿用它们的实际阶段入口并保存修改前内容，用于核对只增加已审阅的文案。Node 和 SQLite 在本机可用；`agent-hooks` 修改前的 Skill 质量检查有既有的 1,926 token 上下文预算警告。当前工具未发现支持全新上下文和只读限制的独立 Reviewer 调度。实施及可独立执行的验证继续，保留跨宿主契约的独立审查要求。

### 004 — 接入契约并完成本机验证

四个英文文件共新增 26 行。[本任务增量](../artifacts/integrate-memory-task-entry/evidence/integration.patch)相对当前工作树的修改前文件生成，反向应用检查通过。共五个新增链接的路径与锚点有效。默认 confirm 的直接脚本输出除新增一条指引外逐字匹配。通过共享调度器实际调用 Pi、Codex、Claude Code 三种宿主的启动路径，覆盖默认 confirm、全局 SOLO 和无效设置回退，均得到正确模式且未创建记忆存储。npm 打包预览包含九份必要资源。`agent-hooks` 的 `skill-quality` 无失败，仍有基线已有的 1,926 token 上下文预算警告；共享协议目录没有单独的 Skill 包。未执行单元测试或项目套件。

隔离根下直接运行 CLI，观察到未初始化项目、显式用户级查询、范围隔离、来源保留、候选排除、幂等重试、空结果以及 SQLite 不可用诊断。工作流路由通过当前源码追踪至工程和完成指导。真实新会话中的检索、复核记忆内容和完成后写入尚未观察，当前会话缺少适用的新鲜只读 Reviewer 调度能力。

## Task Summary

**会话契约**在 [内置契约资源](../../../skills/meta/agent-hooks/references/csl-agent-kit-contract.md)增加按需检索的要求和共享协议链接。

**Task 共享指导**在 [共享协议目录](../../../skills/meta/task-core-lib/shared/protocols/)增加英文记忆协议，并由工程指导接入检索、完成指导接入写入。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 复用现有会话脚本与三个工作流的共享指导，四份文案仅新增 26 行。 | 指导入口依赖当前契约精简工作树，后续合并时须核对关联内容。 |
| Stability | B | 实际调度器和隔离 CLI 覆盖关键各条路径，发布清单和五个链接已核验。 | 尚未核验新宿主会话实际调用 CLI 的时机及异常行为。 |
| Completeness | B | 英文契约、阶段入口和共享协议已实现。 | 真实会话行为证据及 R2 独立审查尚未完成，T2 和 T3 保留待验证。 |

## Block

- Reason: 当前工具无法调度全新且强制只读的独立 Reviewer，亦无可在当前会话直接验证所需新宿主会话任务行为的入口。代码、验证和范围快照保留，T2 和 T3 尚待运行证据。
- Unblock when: 可核验新宿主会话完成任务检索、恢复或完成后写入，且提供可读当前快照的全新只读 Reviewer 调度能力。补齐 T2、T3 证据后进入独立审查及最终核验。

## Result

- T1: 四份英文内容及五个链接经核对。相对任务开始工作树，默认 confirm 脚本注入仅新增一条记忆指引；通过共享调度器复核 Pi、Codex、Claude Code 的默认 confirm、SOLO 和无效配置回退，均注入应有契约与模式，未创建记忆存储。
- Review gate: Required — 当前缺少可读取范围快照的全新只读 Reviewer 调度能力，且 T2/T3 尚需真实会话证据。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨宿主契约引入自动检索与完成后持久化；涉及范围、历史内容的权限边界和不同任务路径的触发时机。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/integrate-memory-task-entry/evidence/17b26b538f2cf59cf8dfbdc67c8c08bf40650fd75d997e059033cb30dfa64b47.json#17b26b538f2cf59cf8dfbdc67c8c08bf40650fd75d997e059033cb30dfa64b47
- Evidence: 执行日志 004、T1、共享调度器及隔离 CLI 观察。本机脚本和 CLI 已检查，新宿主会话的 T2、T3 行为待核验。
- Task fingerprint: 3a01b6493401fa73089b4ce240273550d13d65bb51d66c49ca83b35649abe458
```

## 范围

```
将已审阅的英文文案接入会话契约、工程指导、完成指导和共享记忆协议。覆盖任务执行、规划、Queue 及恢复路径，复用现有 Hook 注册、模式解析和记忆 CLI。保留现有目标对齐、权限、审查和完成门禁。真实业务记忆或项目身份的写入不属于实施验证范围。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "内置会话契约要求适用的 Task 在目标明确后按需检索长期记忆，并指向共享流程。启动注入保持契约正文和运行时模式的职责。"
  },
  {
    "id": "t2",
    "description": "执行、规划、Queue 及恢复路径按当前范围检索。检索失效时普通任务可继续，记忆内容只作为有来源的历史参考。"
  },
  {
    "id": "t3",
    "description": "通过最终验证并完成的任务可保存有证据且可复用的经验。写入有范围、来源和稳定幂等键。"
  }
]
```
