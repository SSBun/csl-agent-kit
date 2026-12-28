---
legacy: true
task_id: assess-shared-sop-fts
reason: historical
source_sha256: df84fa9b6e25a8b05211d27521fddbfdcf2858a4e2bce428e1d2a7e53884a4f6
---

# 评估 SOP 与记忆共用 SQLite 全文检索

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-13 10:56)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/assess-shared-sop-fts/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/assess-shared-sop-fts/original.md)

```
# 评估 SOP 与记忆共用 SQLite 全文检索

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-13 10:56) |
| Kind | Task |

## Scope

评估在现有 SQLite 全文检索基础上为 SOP 增加可重建索引。核对当前代码与实际 SOP，交付设计建议。

## Target
- [x] T1: 核对现有记忆与 SOP 的查询、存储和作用域，说明共用全文检索的可行性、复用边界及可验证的索引方案。

## Plan

1. 核对记忆检索链路和 SOP 的有效目录。
2. 用内存 SQLite 和实际目录比较元数据查询与全文查询，明确索引模型和失效行为。

## Decisions

优先共用 SQLite 调用、NFKC 规范化、中文二元词项和受控查询构造。建议用独立可重建的 SOP 索引数据库，保留 Markdown 作为权威来源。SOP 索引两张表分别保存文件身份与元数据，以及 FTS5 的分字段词项。继续从当前工作区解析有效目录和同名优先级，先过滤可见文件再排序和分页；使用实际工作区标识，避免共享记忆项目 ID 的不同工作树混入。文件新增、修改、删除和覆盖变化应更新索引，SQLite 缺失或索引暂不可用时沿用当前元数据匹配。精确名、名称词项和别名优先，正文 BM25 补充显式搜索，现有自动提示继续使用原有匹配。SOP 列表的名称和描述可从元数据读取。

## Execution Log

### 001 — 核对检索链路

记忆通过 `sqlite3` 子进程查询，权威正文存在 `memories`，`memory_fts` 使用触发器同步派生词项，检索受项目 ID 和状态约束并按 BM25 排序。SOP 由当前工作区、用户与内置的 Markdown 解析有效目录，按名称覆盖，显式匹配尚未检索正文。记忆 CLI 的 FTS5 历史检索无记录。

### 002 — 对照实际 SOP 全文

在 SQLite 3.51.0 `:memory:` 中临时索引 MyTwitter 有效目录的 68 份 SOP，用现有记忆的词项预处理和查询构造检索。「按粉丝规模发现」和「高影响力 X 账号」由当前显式匹配的零条变为 FTS5 排第一的 `x-mvp-user-discovery`。`mvp` 和 `high-follower` 两边均命中目标。`most valuable professional` 两边均无命中。对照验证全文词项可补现有元数据结果，未测索引刷新、持久化和延迟。

## Task Summary

本次为只读架构评估，全文查询实验使用内存 SQLite。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 优先复用现有 FTS 词项及查询能力，建议在现有 SOP 目录解析之后追加正文候选。 | 存储路径与索引结构仍为设计建议。 |
| 稳定性 | A | 核对两条实际查询链路，并用实际目录做了多项对照。 | 持久化、并发刷新及平台性能留待实现验证。 |
| 完整性 | S | 回答可行性、分表复用、作用域、失效与验收，并验证实际漏检。 | 实验为有限案例，不能量化整体召回率。 |

## Result

- T1: 核对 Memory 的 SQLite 调用、中文词项、FTS5 作用域过滤和 SOP 有效目录。用内存 SQLite 对 MyTwitter 的 68 份 SOP 对照，按粉丝规模发现与高影响力 X 账号由零结果提升为目标 SOP 第一名。登记共用查询基础、独立可重建索引、覆盖与刷新、排序与降级建议。持久化和性能未验证。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 可行性分析和内存查询对照，无交付文件改动。
- Snapshot: 无交付文件改动。memory/core.js SHA256 1a87c29e58bcb5436232dc31a7f9860d146c7df5752bdb7d1528dc1e94cb7274；memory/schema.sql 9faedbe26f52765ac49a41334ea4ec3d062b0d2dfc56e6e1bfb06fcf6f901051；memory/store.js cd9fceb6e7660c7e6ac4bd2e7a6f50427a5970ca8bcde1cee029f70e81f6d8e1；sop-candidates.js af52334afb669009b05f896432cbb9b14a72ad013702953ef2781c69e542cc98。
- Evidence: Execution Log 001–002 的源码核对与 SQLite 3.51.0 的实际目录只读对照；Decisions 的设计边界。
- Task fingerprint: 1ff069d764f59a2e0b49e1de60b728b30bcd30fa24dd856addb9755c35063890

## Verification

- Passed: 记录校验和索引差异检查通过，已复核四处源码身份及目标短语确实位于 SOP 正文。未运行单元测试。
```

## 范围

```
评估在现有 SQLite 全文检索基础上为 SOP 增加可重建索引。核对当前代码与实际 SOP，交付设计建议。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "核对现有记忆与 SOP 的查询、存储和作用域，说明共用全文检索的可行性、复用边界及可验证的索引方案。"
  }
]
```
