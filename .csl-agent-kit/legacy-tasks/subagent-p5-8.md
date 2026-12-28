---
legacy: true
task_id: subagent-p5-8
proposal_id: subagent
reason: historical
source_sha256: 899f7102ec7f873d8b850bdee23e3e61a73d53508b354fa4085e3056c976c418
---

# P5.8  实体隔离

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 12:13)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/subagent-p5-8/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/subagent-p5-8/original.md)

```
# P5.8  实体隔离

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 12:13) |
| Artifacts | [Artifacts](../artifacts/subagent-p5-8/) |
| Kind | Task |
| Parent | subagent-p5-delivery |

## Target
- [x] T1: 获用户明确许可后才可创建 Worktree。验证未提交文件的选择性带入、命令授权与环境隔离，禁止默认复制敏感材料。

## Plan

交互确认后才允许创建无检出实体目录，命令单独确认，测试替换 Git 执行器。

## Execution Log

### 001 — 实施与测试

实现 [实体检查](../../../pi/lib/subagent-physical.ts)，限可信 POSIX 环境。临时夹具模拟 Git 创建目录，实际执行 node --check。验证拒绝任一确认时没有创建调用、敏感文件拒绝、选择性带入工作内容及候选覆盖、环境白名单。简化逐级路径检查后复验。没有创建真实 Worktree。

## Task Summary

[主代理入口](../../../pi/extensions/csl-subagent.ts) 仅在有交互确认时创建保留的实体目录。共享 Git 元数据，需手动清理。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 固定命令 | 限 JS 语法检查 |
| 稳定性 | A | 临时夹具 28 项 | Git 创建使用替身 |
| 完整性 | B | 授权及选择性复制 | 未实建 Worktree，文件名过滤不能识别所有敏感内容 |

## Topic

- Schema: task-topic/v1
- Reference: self:subagent
- Repository: local
- Revision: 8c5223fc787f8a9cc32f1c075c27d82588dc5de7512462972ae91ac4f7e0c704
- Applies: P5
- Mode: maintenance

## Result

- T1: 实施与测试观察及局限见执行日志。
- Review gate: Passed — 复审记录 63eeb78b-e0d8-4ec3-aa1e-172a0bc2796f 已核对，无阻断项。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 权限和状态一致性
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/subagent-p5-8/evidence/2c9bf7805854d568c153e8d90d090e4d63b8d32bc7fb12986c9699641ef7adf7.json#2c9bf7805854d568c153e8d90d090e4d63b8d32bc7fb12986c9699641ef7adf7
- Evidence: T1
- Task fingerprint: dd600af05919bb533c7b049e0e2bf172f6cad36a2d5c3553ef339588e186d900

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/subagent-p5-8/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/subagent-p5-8/evidence/2c9bf7805854d568c153e8d90d090e4d63b8d32bc7fb12986c9699641ef7adf7.json#2c9bf7805854d568c153e8d90d090e4d63b8d32bc7fb12986c9699641ef7adf7 | no blocking findings | 8828bbbec40174ca5b5365921bef994bf3236942a75bcc2645261a3545df7738 |

## Verification

- Passed: 核对阶段测试、类型检查和快照报告。限制见日志。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "获用户明确许可后才可创建 Worktree。验证未提交文件的选择性带入、命令授权与环境隔离，禁止默认复制敏感材料。"
  }
]
```
