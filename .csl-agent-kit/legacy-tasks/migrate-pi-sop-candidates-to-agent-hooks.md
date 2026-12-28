---
legacy: true
task_id: migrate-pi-sop-candidates-to-agent-hooks
reason: historical
source_sha256: 302bd0b803f0741be8a6610b7e76eb5b1e09a680067ef11d4e09dfc2b30770f0
---

# 将 Pi 的 SOP 候选检索迁入内置 Agent Hooks

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 13:41)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/migrate-pi-sop-candidates-to-agent-hooks/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/migrate-pi-sop-candidates-to-agent-hooks/original.md)

```
# 将 Pi 的 SOP 候选检索迁入内置 Agent Hooks

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 13:41) |
| Artifacts | [Artifacts](../artifacts/migrate-pi-sop-candidates-to-agent-hooks/) |
| Kind | Task |

## Target
- [x] T1: Pi 的候选 SOP 检索以默认启用的内置 prompt-submit 规则运行，可独立查看、启用和停用。
- [x] T2: 普通消息和排队消息沿用现有候选匹配与展示，既有工具前提醒随候选状态工作。
- [x] T3: 迁移范围为 Pi 的候选检索，保留 SOP 摘要和其他宿主的现有行为。

## Plan

1. 为 Pi 的 `prompt-submit` 增加内置规则，复用现有 SOP 匹配器。
2. 让 Pi 从规则返回的候选生成现有摘要和提醒，验证普通消息、排队消息与独立启停。

## Execution Log

### 001 — 确认迁移范围

用户确认本次只迁移 Pi 的候选检索。当前两个消息入口共用提交处理函数，SOP 匹配结果也用于工具前的界面提醒。因此内置规则返回同一批候选给 Pi，Pi 沿用现有展示和提醒。摘要加载和其他宿主的注册继续走原有路径。

### 002 — 验证注册、启停与发行内容

本地 CLI `show --host pi` 报告新规则默认启用、有效且受支持。在隔离数据目录中调用真实分发器和 Pi 扩展回调，核对项目候选、普通和排队消息、单次工具前提醒及 CLI 停用和恢复。停用后当前轮候选与提醒消失，SOP 摘要逐字一致。Codex 和 Claude Code 的分发不产生该规则的输出。`npm pack --dry-run` 确认发行清单包含规则、可执行入口、共享匹配器和 Pi 扩展。TypeScript 定向检查、规则校验、脚本语法检查和两仓差异检查通过。Skill Quality 无失败，`agent-hooks` 初始篇幅估算为 2008 token，原有预算警告仍在。未执行单元测试。

## Task Summary

**Agent Hooks** [内置规则](../../../skills/meta/agent-hooks/) 在 Pi 的 `prompt-submit` 调用共享 SOP 匹配器。

**Pi 适配器** [扩展](../../../pi/extensions/) 使用规则返回的候选生成原有提示内容和工具前界面提醒。

**回归覆盖** [测试](../../../tests/) 增加独立启停、排队消息和提醒的断言。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | A | 同一匹配器和展示函数，新增一个注册和一个脚本入口。 | Pi 分发时增加一次脚本调用。 |
| 稳定性 | A | 真实 CLI 启停和分发在隔离环境通过，维护现有提醒和宿主边界。 | 未运行完整单元测试或发送供应商请求。 |
| 完整性 | A | 普通与排队消息、摘要以及默认启用和恢复都有独立观测，发行清单完整。 | 本次本地改动未发布。 |

## Result

- T1: 内置规则默认启用。隔离环境通过实际 CLI 停用与恢复，并由当前 Pi 分发器消费。
- T2: 普通和排队消息生成相同的项目 SOP 候选格式，工具前只提醒一次，停用后无候选和提醒。
- T3: SOP 摘要停用前后逐字一致。Codex 和 Claude Code 分发不匹配新规则，现有宿主注册文件保持原样。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅迁移现有建议型候选的触发位置和启停归属，复用现有匹配、显示和提示。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/migrate-pi-sop-candidates-to-agent-hooks/evidence/97b8575bb1bfbef28f917ffbc90a30662052e19d760ff61e1eda5add294f4979.json#97b8575bb1bfbef28f917ffbc90a30662052e19d760ff61e1eda5add294f4979
- Evidence: 执行日志 002，隔离实跑 Hook 注册、Pi 回调与两种状态，发行清单和静态检查。
- Result clarity: 用户确认只迁移 Pi 候选检索及其提示。
- Bounded impact: 新增规则限定 Pi，摘要和其余宿主现有路径保留。
- Low risk: 候选为建议，错误可用原有规则开关恢复，不改变工具权限。
- Sufficient verification: 实际 Hook 分发和扩展回调冒烟检查覆盖启停、两条输入路径、提醒和其他宿主过滤。
- Task fingerprint: e879ab53a9d536e53bfd8d2b8f022fcb42438571a95d1a1a07dab9aa56e6f5cb

## Verification

- Passed: 核对五份改动内容快照和两仓差异格式，发行清单包含可执行入口。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Pi 的候选 SOP 检索以默认启用的内置 prompt-submit 规则运行，可独立查看、启用和停用。"
  },
  {
    "id": "t2",
    "description": "普通消息和排队消息沿用现有候选匹配与展示，既有工具前提醒随候选状态工作。"
  },
  {
    "id": "t3",
    "description": "迁移范围为 Pi 的候选检索，保留 SOP 摘要和其他宿主的现有行为。"
  }
]
```
