# 第21轮：内置优先、仅必要时扩展谓词的基准

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-16 14:58) |
| Artifacts | [Artifacts](../artifacts/memory-optional-predicate/) |
| Kind | Task |

## Target
- [x] T1: 比较 C、D 与按需扩展 E 的语义、父谓词、限定、扩展必要性、词表增长、查询、未来任务和成本，保存可复算的隔离评估与报告，不合并。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 仅合成场景隔离评估，保留产品审批和时间设计
- Mode: implementation

## Plan

1. 冻结内置优先规则、必要扩展判定、角色方向和引文计分；开发、历史回归、新案例分开。
2. 真实模型抽取 C、D、E，独立会话对照结构与附原文答题。补测 SQLite 成本、图查询和 E 向量文档。
3. 核对原始响应和摘要，复算记录，追加中文专题报告并独立审查。

## Execution Log

- 开发后锁定 `75e762c81312df016800cf0c68d55a9a10d55717fc9f63d9bc6d07eede7acbf9`，正式采集前记录补充对照设计。旧题独立复算。SQLite 三档规模已完成，使用预设标签而非真实词频。
- 正式 54 会话后另采集六次只遮蔽 E 的新阅读，原成绩保留。向量与压测记录单列。

## Task Summary

E 24个常规关系均不扩展，12个动作中扩展11个，唯一缺项由角色保留。结构题 C/D/E 17、18、18，遮蔽 E 后12。第21轮报告记录指标与边界；未更改产品。

## Result

- T1: 正式54会话，另开发回归18与遮蔽6。E 扩展11/36，多余0/24，必要缺失1/12。正式、遮蔽、向量、SQLite分数逐字节复算，报告第21轮含限制。
- Review gate: Passed — 独立审查覆盖19个文件和相关入口，无阻断项。保留角色、样本限制。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 谓词必要性标注和跨实验性能解释存在不确定性
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-optional-predicate/evidence/d8f89bcbb08e697a4d6bcc2eb67a78e78dc2295ab9425cc6a6cd5c644fb930a2.json#d8f89bcbb08e697a4d6bcc2eb67a78e78dc2295ab9425cc6a6cd5c644fb930a2
- Evidence: 独立对照和主评分复算，链接语法通过
- Task fingerprint: 7a4d300f7248052a4eef05d3884ebf1587b281b86f486bafee952a2aed1d5b03

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/memory-optional-predicate/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/memory-optional-predicate/evidence/d8f89bcbb08e697a4d6bcc2eb67a78e78dc2295ab9425cc6a6cd5c644fb930a2.json#d8f89bcbb08e697a4d6bcc2eb67a78e78dc2295ab9425cc6a6cd5c644fb930a2 | no blocking findings | 0b708c8bcd85fdca6832151aedddd04552da8c5fbfb67e48397353f50ffea2e3 |

## Verification

- Passed: 主实验与三项补充控制复算一致，语法、306+28链接、19文件快照通过。未跑单元或全仓测试。
