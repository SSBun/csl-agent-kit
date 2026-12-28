---
legacy: true
task_id: memory-hybrid-search
proposal_id: layered-memory-system
reason: historical
source_sha256: ba53224463d99082446d30c0a9e802fa1d01f18a001511c1a8364673570d71c7
---

# 实现 FTS5 与向量混合检索及重排

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 02:05)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/memory-hybrid-search/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/memory-hybrid-search/original.md)

```
# 实现 FTS5 与向量混合检索及重排

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 02:05) |
| Artifacts | [Artifacts](../artifacts/memory-hybrid-search/) |
| Kind | Task |

## Plan

按范围建立派生库，接入真实本地 Qwen3 推理、融合和重排，原检索保持默认。固定四路评分与新样本，开发组调阈值后一次运行新组，检查失败与权限边界。

## Execution Log

### 001 — 实现与标定

使用宿主缓存的 Qwen3 嵌入模型和临时下载并核对摘要的重排模型。SQLite 主库只读，临时派生库原子发布。设计锁 97e9b9f4824a0ef99e76bf6f37f5730062ea680a219e7d014ae19fa616f6ffdd。开发初版发现错误数字和词法误删，增加数字核查、保留词法候选和两档余弦阈值。

### 002 — 自检

34 条开发查询和 16 条新查询四路对照，最终两组产品摘要一致。新组混合和重排 12/12，旧留出组重排仍有 1 次误报。千条宽查询重排 P95 1041.90 ms。双主库适配器、降级、小预算、审批隔离、历史复算、技能质量与 122 个本地链接通过。已停止服务并清理临时下载，未启用真实项目，未运行全仓测试。

## Task Summary

交付可选本机向量、混合、重排和全量重建 CLI，报告第 8 轮。同步适配器独立于异步增量契约。未验证其他模型、GPU 峰值和长期运行。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 复用主库范围与预算，派生库可重建 | 需要本地服务和 curl |
| Stability | A | 原检索标签、两种主库适配器和失败降级均验证 | 需手动重建，重排较慢 |
| Completeness | A | 四路真实模型、索引与延迟、故障、权限和复现文档齐备 | 小规模相关性样本，未做生产部署 |

## Target
- [x] T1: 实现可选本地向量索引、FTS5 混合检索与重排，保持范围隔离、SQLite 权威和故障降级，分组评估并追加第 8 轮报告。

## Topic

- Schema: task-topic/v1
- Reference: self:layered-memory-system
- Repository: local
- Revision: c2f27f9b2d418a039bac118c14e86aba2ac966a6934ac0e0cdf617c6fe32fa4f
- Applies: 可选向量索引、混合检索与隔离
- Mode: implementation

## Result

- T1: Qwen3 本地嵌入和重排真实运行，50 题四路对照及千条规模测量，项目范围、修订与故障降级见第 8 轮和日志 002。
- Review gate: Skipped — [no-subagent] 当前 Pi 只有审查配置，无独立子代理或审查调度，MCP 搜索无结果。仅自动 R2，没有显式审查义务。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨进程本机推理、派生库重建、权限和排名。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-hybrid-search/evidence/b1b8e3760fe7741d594907d0517e63b239cfa43ff755d74b4554f557b984d2e4.json#b1b8e3760fe7741d594907d0517e63b239cfa43ff755d74b4554f557b984d2e4
- Evidence: 第 8 轮报告、开发与新组原始观测及日志 002。
- Task fingerprint: 5e9e319dd84e6837c9dcf6785c3ef712348d6c8dc5464fe459ff4a053d19bc75

## Verification

- Passed: 快照、三次离线复算、真实模型边界、技能质量、专题及 122 个链接通过。自评保持。未运行全仓测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "实现可选本地向量索引、FTS5 混合检索与重排，保持范围隔离、SQLite 权威和故障降级，分组评估并追加第 8 轮报告。"
  }
]
```
