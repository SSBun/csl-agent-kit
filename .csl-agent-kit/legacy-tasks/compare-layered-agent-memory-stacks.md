---
legacy: true
task_id: compare-layered-agent-memory-stacks
proposal_id: layered-memory-system
reason: historical
source_sha256: bb325fd32c10f7b95fe7076e1255d29ac5f4c3557458ad9ae6396d9778cdebf9
---

# 比较分层 Agent 记忆技术栈

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 14:02)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/compare-layered-agent-memory-stacks/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/compare-layered-agent-memory-stacks/original.md)

```
# 比较分层 Agent 记忆技术栈

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 14:02) |
| Kind | Task |

## Target
- [x] T1: 对比分层 Agent 记忆的文件与后台整理、全文与向量、图与混合检索及其他主要路线，核实代表性实现。
- [x] T2: 说明各路线对用户级和项目级隔离、更新、召回、成本及可验证性的影响，为新系统设计提供依据。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 分层 Memory 的作用域、存储、后台维护与召回设计
- Mode: maintenance

## Scope

为新一代用户级与项目级记忆系统比较公开技术路线。结论用于选型，既有规范与当前实现差异作为背景。交付为对话中的比较分析。

## Execution Log

### 001 — 归属与基线

将本任务关联到 `layered-memory-system`。采用修订 `c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f`，规范文档的 SHA-256 与登记一致。Topic 的旧基线要求提案、审计和恢复，当前 `docs/memory.md` 则明确只保留当前知识并取消历史恢复；新设计应把保留政策作为显式决策。

### 002 — 外部实现与边界

[Claude Code](https://code.claude.com/docs/en/memory) 使用本机按仓库隔离的 Markdown 索引与按需读取，[Codex](https://developers.openai.com/codex/memories) 明确区分后台提取、合并和后续注入。DeepSeek 官方 Harness 固定到 `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`，核实[会话压缩](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/subsystems/compaction.md)与默认关闭的[第三方 Memory MCP 接入](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/user/guide/mcp-memory.md)。[OpenClaw](https://docs.openclaw.ai/concepts/memory-builtin) 是 Markdown 与全文、向量混合的实例，另有独立后台[整理](https://docs.openclaw.ai/concepts/dreaming)。[Engram](https://github.com/Gentleman-Programming/engram) 和 [Codewhale](https://github.com/codewhale-hq/Codewhale/blob/main/docs/MEMORY.md) 以 SQLite 为权威，后者支持 global/workspace 两级及候选审核。

### 003 — 检索、权限和生命周期分析

比较原文扫描、FTS5/BM25、向量、混合、关系数据库和时序图，并区分 [Graphiti](https://github.com/getzep/graphiti) 的时态关系与 [GraphRAG](https://microsoft.github.io/graphrag/query/overview/) 的图与社群摘要。另查 [Mem0](https://docs.mem0.ai/core-concepts/memory-operations/search)、[Letta](https://docs.letta.com/concepts/memfs/)、[LangGraph](https://docs.langchain.com/oss/python/langgraph/memory) 及 [RAPTOR](https://arxiv.org/abs/2401.18059)。选择本地优先、两级隔离、同库多索引作为可评估候选，以双语与符号召回、作用域、过期修订、删除残留、延迟和成本决定升级，参考 [LongMemEval](https://arxiv.org/abs/2410.10813) 的记忆更新与无答案拒答维度。SQLite 3.54.1 内存示例确认默认 `unicode61` 未命中示例中的连续中文子词，trigram 可命中四字词，两个分词器均未用 MATCH 命中两字词。该示例不提供产品级召回率。外部产品通过官方文档与公开源码核对，未运行产品或对比基准。

## Task Summary

本次交付对话中的架构分析。产品代码、记忆库和 Topic 规范无改动。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 区分作用域、权威存储、提炼和召回，以对应案例给出升级条件。 | 比较覆盖与本 Topic 相关的主流路线。 |
| 稳定性 | A | 核对官方文档和固定版本源码，复查 Topic 规范摘要与现行文档，并运行小型内存查询。 | 未测外部产品实际运行表现。 |
| 完整性 | S | 覆盖文件、全文、向量、图及组合方案，并说明生命周期、权限和评估。 | 架构建议尚未实施或成为 Topic 规范。 |

## Result

- T1: 核实 Claude Code、Codex、DeepSeek Harness、OpenClaw 及其他代表性方案，覆盖文件、全文、向量、混合、关系与时序图。
- T2: 比较短期与长期、用户与项目隔离、更新和删除、查询准确性及成本，并记录基线选择与升级评估标准。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 用户请求对话中的选型分析，文件改动属于任务及 Topic 关联记录。
- Snapshot: 公开来源及本地 SQLite 示例，Topic c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Evidence: 执行日志 001–003 列出核对的文档、公开源码固定版本和内存查询结果。
- Task fingerprint: 128eccbd1d6acbc672b039567bbd29633dea1ae44b466984e3a25e57e45d2796

## Verification

- Passed: 逐项核对用户范围、公开实现证据、作用域和建议边界，确认 Topic 规范与本任务采用修订一致。
```

## 范围

```
为新一代用户级与项目级记忆系统比较公开技术路线。结论用于选型，既有规范与当前实现差异作为背景。交付为对话中的比较分析。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "对比分层 Agent 记忆的文件与后台整理、全文与向量、图与混合检索及其他主要路线，核实代表性实现。"
  },
  {
    "id": "t2",
    "description": "说明各路线对用户级和项目级隔离、更新、召回、成本及可验证性的影响，为新系统设计提供依据。"
  }
]
```
