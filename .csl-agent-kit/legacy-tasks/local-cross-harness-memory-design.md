---
legacy: true
task_id: local-cross-harness-memory-design
reason: historical
source_sha256: 8c85e4560ec5b8391b9833cd2a08da4a5496c4510aa709d48e346925d96bcc73
---

# 本地跨 Harness 共享记忆架构设计

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-09 17:14)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/local-cross-harness-memory-design/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/local-cross-harness-memory-design/original.md)

```
# 本地跨 Harness 共享记忆架构设计

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-09 17:14) |
| Artifacts | [Artifacts](../artifacts/local-cross-harness-memory-design/) |
| Kind | Plan |

## Target
- [x] T1: 实现统一 CLI 与共享记忆核心，支持 remember、retrieve、get、revise、forget、feedback，提供稳定 JSON 和错误语义。
- [x] T2: SQLite 持久化记忆正文、来源、范围、状态与版本；FTS5 external-content 索引只检索适用范围内的有效记忆，并支持幂等写入及版本冲突检查。
- [x] T3: 使用 .csl-agent-kit/memory.json 保存稳定项目身份，支持项目目录映射与用户级、项目级隔离。
- [ ] T4: 提供通过 CLI 使用记忆的 agent-memory Skill，并完成允许的功能检查、Skill 质量检查与适用审查。

## Scope

实现同一台电脑上的共享记忆 CLI、核心与 Skill。第一版只使用 FTS5，不实现向量、图谱、Dreaming、MCP、跨设备同步、导入导出或宿主启动 Hook。不替换 Rules、SOP、Task、Topic，不迁移旧数据。不运行单元测试或项目测试套件。

## Decisions

采用 SQLite 作为唯一权威记忆存储，sqlite3 CLI（>=3.35，启用 FTS5 和 JSON）作为适配。核心与 CLI 均使用现有 CommonJS，不新增 npm 依赖，不提升包的 Node >=18 声明。FTS5 external-content 索引引用可重建的词项流；中文使用连续双字词项，查询片段至少两个汉字。历史修订和幂等响应属于快照数据，可能保留正文副本，均非独立权威正文。

用户已确认项目身份文件为 .csl-agent-kit/memory.json；本机数据根下 memory/memory.sqlite 集中保存用户级和项目级记忆。本次未初始化真实项目、未写入真实记忆。

统一 CLI 包括 init、remember、retrieve、get、revise、forget、feedback。推断进入候选状态，普通检索仅返回 active。更新检查版本，写入以范围和幂等键保证重试；永久删除清理正文、历史和反馈，并将旧幂等响应替换为无正文墓碑，防止旧请求重试复活记忆。检索预算为正文字符，未宣称模型 token 预算。记忆不自动升级为 Rules 或 SOP，不覆盖 Task、Topic 权威记录。

## Plan

1. 已交付核心、CLI、项目身份解析、Skill 及 Claude 显式发现清单。
2. 已记录 43 项临时环境 CLI 功能观察、语法检查、Skill 质量检查和 npm 打包预览；详见证据目录。
3. 下一步需要可用的独立只读 Reviewer，对当前内容快照执行 task-review；确认发现由主 Agent 修复并更新证据。
4. 独立审查通过后，重新核对实际文件与快照，执行最终验证并关闭任务。

## Execution Log

### 001 — 设计范围与已有证据

用户要求本地跨 Harness 共享记忆，并希望统一 API 隐藏存储细节。本次交付完整架构建议，所有新增能力均为拟议设计。此前已读取 agent-rules 的注入脚本并观察 Pi Hook 为 active；该机制启动时拼接规则文件，不能据此推断其他 Harness 已接入新记忆系统。任务 list 命令因现有记录缺少标准状态行失败；本任务创建及读取成功，未修改无关记录。

### 002 — 第一版实施范围与能力检查

用户已确认最近一条完整实施 Target，要求开始第一版实现。Node v22.22.3、sqlite3 3.51.0 与 FTS5 可用；包仍声明 Node >=18，采用 sqlite3 CLI 作为数据库适配，避免提升整个包的 Node 要求。当前已有无关 Guard 修改，不纳入本任务。当前工具列表未提供独立子 Agent 调度，R2 必需审查的可用性尚未满足；继续实施和自检，无法满足时保留明确阻塞。

### 003 — 实现与首轮功能观察

已接入主 CLI、新建 SQLite/FTS5 核心、项目身份解析和 agent-memory Skill，并在 Claude 显式技能清单中登记。临时数据根下观察到中英文检索、项目隔离、用户级合并、候选排除、幂等重放、版本冲突、历史读取、反馈及撤回行为。首轮 purge 实际删除成功，但 secure_delete PRAGMA 产生额外 stdout，导致返回解析失败；已移除该 PRAGMA，永久删除仅承诺逻辑删除，物理擦除限制写入命令契约，待后续验证。语法检查与 agent-memory 质量检查通过（零警告），不代表全部功能已验证。

### 004 — 当前实现的自检与审查缺口

当前实现经 43 项真实 CLI 功能检查通过，包括四进程同键提交、双进程同版本修订、并发项目初始化、项目移动/相同身份目录、范围隔离、历史分页、候选排除、撤回、永久删除重放及数据库/FTS 完整性。永久删除已补充旧请求墓碑，旧 remember 重试返回 MEMORY_PURGED，不复活已删除内容。get 的当前记录和历史使用同一 SQL 语句读取，避免多次读取跨越并发修订。完整观察见 [CLI 证据](../artifacts/local-cross-harness-memory-design/evidence/cli-observations.json)，可重放步骤在同目录 cli-check.cjs。

语法检查、agent-memory 的 skill-quality（零警告）、git diff --check 通过；npm pack --dry-run --ignore-scripts 确认九个涉及运行与发现的文件均被包含。内容 SHA256 与宿主发现配置静态核对见 [验证摘要](../artifacts/local-cross-harness-memory-design/evidence/verification-summary.json)。未运行单元测试或项目套件；未验证真实宿主会话 Skill 加载，未在 Node 18、Windows 或 Linux 上运行。本机实际环境为 Node v22.22.3 与 SQLite 3.51.0。

当前没有独立子 Agent 调度工具，无法执行 R2 必需的 fresh read-only task-review。未启动 Reviewer、未记录审查通过、未完成最终验证或完成任务。

## Task Summary

**记忆核心**：[bin/memory/](../../../bin/memory/) 新增 SQLite 适配、schema、项目身份解析、范围与生命周期处理、FTS5 检索及 JSON CLI。

**主 CLI**：[bin/csl-agent-kit.js](../../../bin/csl-agent-kit.js) 接入 memory 命令，并在顶层帮助中显示入口。

**Agent Memory Skill**：[skills/meta/agent-memory/](../../../skills/meta/agent-memory/) 新增使用指导和完整命令契约，明确来源、范围、检索限制及失败处理。

**Claude 发现配置**：[.claude-plugin/](../../../.claude-plugin/) 将新 Skill 加入显式清单；Codex 和 Pi 沿用其既有 skills 根目录配置。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 核心、存储、项目身份与薄 CLI 职责明确；无新增 npm 依赖，复用本机 SQLite。 | 依赖外部 sqlite3；每次调用需初始化连接和检查 schema，有进程启动开销。 |
| Stability | A | 43 项 CLI 功能观察覆盖主要读写、并发、隔离、删除及索引一致性；语法和 Skill 质量检查通过。 | 未运行单元或项目套件；仅验证本机 Node 22/macOS，尚无独立审查和真实宿主会话证据。 |
| Completeness | B | 核心、CLI、项目身份与 Skill 已交付，包预览包含所需文件。 | 必需独立审查尚不可执行，T4 与最终交付门槛未全部满足，任务必须保留阻塞。 |

## Block

- Reason: 当前会话没有独立子 Agent 调度及只读隔离工具，无法完成 R2 必需的 task-review；实现与自检已保存，未宣称审查通过。
- Unblock when: 提供可读取当前仓库及证据的全新只读 Reviewer 调度能力，恢复本任务后核对当前内容并执行独立审查；如发现问题先修复，再完成最终验证。

## Result

- T1: 当前 CLI 入口经临时数据根的 43 项功能观察验证六个记忆操作与稳定 JSON/错误行为；源文件 SHA256 和复现步骤见 artifacts/local-cross-harness-memory-design/evidence/verification-summary.json、cli-check.cjs。
- T2: 当前 SQLite 核心经范围隔离、候选排除、幂等重放、并发写入和版本冲突、索引更新、撤回/删除及 FTS integrity-check 观察；全部通过。完整结果见 artifacts/local-cross-harness-memory-design/evidence/cli-observations.json；仅本机 Node22/SQLite3.51 运行，不声称跨平台或独立审查通过。
- T3: 当前实现通过重复和并发 init、不同项目 ID、目录移动、相同身份目录共享、显式项目 ID、Git 边界及用户级无项目操作观察。未初始化真实工作区或迁移旧数据。
- Review gate: Required — R2 必须进行全新只读 task-review；当前工具列表没有独立子 Agent 调度能力，未执行审查且不得以自检替代。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 新增共享持久化核心、并发事务与永久删除操作，涉及跨命令一致性、范围隔离与数据丢失风险，不满足 R1 的低风险及有界交互豁免。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/local-cross-harness-memory-design/evidence/ca7eafa0829d674f8ef9c086a7653146e9c059eea2b2de51e09ce766b859f279.json#ca7eafa0829d674f8ef9c086a7653146e9c059eea2b2de51e09ce766b859f279
- Evidence: 当前源文件与证据已冻结为 13 文件快照；43 项临时环境 CLI 功能观察通过，五个 JavaScript 语法检查、Skill 质量检查零警告及打包预览通过。T4 中独立审查不可用，未标记完成；详见 Self Assessment 和 verification-summary.json。
- Task fingerprint: 634f2b99f10b95cb2a607d8153b22e67e609ba7e0d0cb7c7d5dfa977de6be449
```

## 范围

```
实现同一台电脑上的共享记忆 CLI、核心与 Skill。第一版只使用 FTS5，不实现向量、图谱、Dreaming、MCP、跨设备同步、导入导出或宿主启动 Hook。不替换 Rules、SOP、Task、Topic，不迁移旧数据。不运行单元测试或项目测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "实现统一 CLI 与共享记忆核心，支持 remember、retrieve、get、revise、forget、feedback，提供稳定 JSON 和错误语义。"
  },
  {
    "id": "t2",
    "description": "SQLite 持久化记忆正文、来源、范围、状态与版本；FTS5 external-content 索引只检索适用范围内的有效记忆，并支持幂等写入及版本冲突检查。"
  },
  {
    "id": "t3",
    "description": "使用 .csl-agent-kit/memory.json 保存稳定项目身份，支持项目目录映射与用户级、项目级隔离。"
  },
  {
    "id": "t4",
    "description": "提供通过 CLI 使用记忆的 agent-memory Skill，并完成允许的功能检查、Skill 质量检查与适用审查。"
  }
]
```
