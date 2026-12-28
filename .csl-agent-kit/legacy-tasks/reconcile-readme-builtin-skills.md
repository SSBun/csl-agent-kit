---
legacy: true
task_id: reconcile-readme-builtin-skills
reason: historical
source_sha256: baff88faf8d907206b0159b56c83fd19b3e7a366a2cecd599033674bd1fdb881
---

# 按当前仓库核对并更新 README 内置技能说明

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 19:27)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/reconcile-readme-builtin-skills/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/reconcile-readme-builtin-skills/original.md)

```
# 按当前仓库核对并更新 README 内置技能说明

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 19:27) |
| Kind | Task |

## Plan

对照技能目录、宿主清单和安装预览，校正示例、能力表与分类，检查链接、译文及 Guard 保留情况。

## Execution Log

### 001 — 安装范围

当前 skills/meta 的 16 个技能与 Claude 清单对应；npm 打包该目录，Codex、Cursor 和 Pi 指向 skills。三个 CLI 目标 dry-run 均成功。独立 CSL Skills 源码和说明确认 14 个外部技能，commit-guard 仅手动使用。保留各 README 既有未提交内容。

### 002 — 更新和验证

十版默认示例使用 task-plan、task-review、agent-rules，目录链接至 16 个内置技能，外部技能单列。GitHub 匿名请求返回 404，已通过授权只读查询核实外部仓库为私有且 main 有 14 个技能。GFM 解析确认各版目录与清单一致、490 个本地路径可达、页内导航匹配、Guard 段落与原副本一致。未运行测试或实际安装。

## Task Summary

**项目说明** [英文首页](../../../README.md) 和 [九份译本](../../../docs/i18n/) 修订默认示例、能力表、安装与访问前提、技能链接、手动提交检查与宿主限制。

## Self Assessment

| 维度 | 评级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 按任务、Agent 和辅助工具分组三行 | 多语言目录仍需同步维护 |
| 稳定性 | A | 只改说明，核对原 Guard 段落和所有本地资源 | 未在 GitHub 线上查看排版 |
| 完整性 | A | 目录匹配技能源码与宿主清单，安装预览成功 | 未实际安装，未验证已发布包 |

## Target
- [x] T1: 根据当前技能源码和实际安装入口，校正十种语言 README 的内置技能清单、数量、用例、安装说明和外部技能链接，保留 Guard 展示及无关改动。

## Result

- T1: 十版目录均与 16 个内置技能一致，默认示例仅引用核心技能。已核实私有外部仓库 14 项、手动检查与已移除 Hook 的区别，Guard 内容未变。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅更正 README 说明
- Snapshot: SHA256 manifest e8ab285ee780a673fe473aa5fbfd731358f58d172d70739ef9e05bd0a31f1d27
- Evidence: 任务日志 001、002
- Result clarity: 按当前源码和安装范围更正
- Bounded impact: 仅十版说明文字和链接
- Low risk: 无安装、发布或代码变更
- Sufficient verification: 安装预览、GFM 目录和路径核对通过
- Task fingerprint: 76c4695c018d2fbe1c166991d846f91f173622371f92a68b67daeeb8dc619c37

## Verification

- Passed: 摘要一致，差异格式检查通过，未运行项目测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "根据当前技能源码和实际安装入口，校正十种语言 README 的内置技能清单、数量、用例、安装说明和外部技能链接，保留 Guard 展示及无关改动。"
  }
]
```
