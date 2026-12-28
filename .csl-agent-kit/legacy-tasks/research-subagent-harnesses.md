---
legacy: true
task_id: research-subagent-harnesses
reason: historical
source_sha256: 325c463db351a71e68bbd876830033a95ead09ee4e584e94458a5223063319a1
---

# 调研主流 Agent Harness 的子代理架构

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-14 17:22)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/research-subagent-harnesses/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/research-subagent-harnesses/original.md)

```
# 调研主流 Agent Harness 的子代理架构

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-14 17:22) |
| Kind | Task |

## Target
- [x] T1: 依据公开采用度与一手资料比较主流子代理实现，给出适用于 CSL Agent Kit 的设计建议和限制。

## Plan

按社区关注度筛选编码宿主，核对派发、隔离、回传和恢复机制，给出分阶段建议。

## Execution Log

### 001 — 样本与证据

GitHub API 查询七个候选仓库的星标数，选取前六。读取 Claude Code 官方文档及五个项目的源码快照，对照 Cline 和 Gemini CLI 文档。Claude Code 仅判断公开行为，Pi 仅分析示例，不推断默认安装行为。

## Task Summary

本次仅调研，未改动产品组件。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 围绕 R2 和通用委派比较六个样本 | 未扩展到通用智能体框架 |
| 稳定性 | A | 固定五个源码版本，区分文档与实现 | 未实测各宿主 |
| 完整性 | A | 比较上下文、权限、运行控制、结果和适配选择 | 星标仅反映社区关注度 |

## Result

- T1: GitHub 关注度与 Claude Code 官方子代理文档，OpenCode e454d479、Codex 4a0dc511、Pi a72730a7、Gemini CLI 1ae374fd、Cline df56020e 对照得出隔离与生命周期建议，未实测。
- Review gate: Skipped — 纯调研，无审查要求
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 仅聊天调研
- Snapshot: harness-comparison-e454d479-4a0dc511-a72730a7-1ae374fd-df56020e-claude-docs
- Evidence: T1
- Task fingerprint: d2cfb6cd684392f42e5f5602cc9a77e40e4a01e6c6f0f63ac6eafc0516448631

## Verification

- Passed: 复核六个样本的来源、版本、隔离边界和适用范围。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "依据公开采用度与一手资料比较主流子代理实现，给出适用于 CSL Agent Kit 的设计建议和限制。"
  }
]
```
