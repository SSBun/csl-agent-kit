---
legacy: true
task_id: recursive-sop-discovery
reason: historical
source_sha256: da340bf556f7daaa2ea3cd9f7f35d97a5182bd346e6d9430cf2876024732dc9b
---

# 支持分类目录中的 SOP 自动发现

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-10 10:59)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/recursive-sop-discovery/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/recursive-sop-discovery/original.md)

```
# 支持分类目录中的 SOP 自动发现

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-10 10:59) |
| Artifacts | [Artifacts](../artifacts/recursive-sop-discovery/) |
| Kind | Task |

## Scope

仅修改 agent-sops 包的发现实现与入口说明。不移动全局 SOP，不修改用户级 SOP，不变更候选评分规则。

## Plan

1. 统一候选与摘要的发现逻辑。
2. 检查递归、引用排除、字段类型、覆盖和冲突路径。
3. 完成语法、Skill Quality 与最终差异检查。

## Decisions

用户在完整规则提案后要求实现，沿用该提案的目标与边界。使用已有 yaml 依赖解析 frontmatter。冲突来源不任意选取定义，也不回退到较低来源；有效的更高来源仍可覆盖。扫描不跟随子目录或文件符号链接。未运行单元测试或项目测试套件。

## Execution Log

### 001 — 统一发现与完成行为检查

确认 Shell 摘要和 JavaScript 候选原来分别扫描，Pi 的上下文入口直接调用 loadSops。已将 Shell 改为调用 JavaScript 的摘要模式，统一递归、references 排除、必填字符串校验和同源重名处理。

临时目录的直接行为检查显示：嵌套用户 SOP 和项目覆盖项可加载；references 内带完整元数据的文件、缺字段/数字/空白字段文件与符号链接不会加载；损坏 YAML 和同源重名提供诊断；冲突不会暴露内置回退。摘要与候选加载器返回名称完全一致。当前全局 42 个 SOP 均正常加载。JavaScript 与 Shell 语法检查、Skill Quality（无警告）、git diff --check 均通过。

任务全量 list 因已有记录缺少标准状态行失败；当前任务 create/resume 成功。未修改其他任务记录或原有工作区变更，最终全量校验可能仍受既有记录影响。

## Task Summary

**SOP 发现组件**：[agent-sops](../../../skills/meta/agent-sops/) 统一候选和摘要的递归发现，使用 YAML frontmatter 校验 SOP，排除引用目录与符号链接，提供同源重名诊断，并保留来源优先级。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 删除 Shell 中重复实现，候选和摘要共用 loadSops；复用现有 yaml 依赖。 | 未知有实质复杂度缺口。 |
| Stability | A | 临时目录直接观察覆盖嵌套、排除、字段类型、损坏 YAML、同源冲突与跨来源覆盖；真实全局目录加载成功。 | 未运行单元测试、项目套件，也未重启 Harness；证据限于脚本运行与静态调用链。 |
| Completeness | S | 全部目标规则贯通两种发现入口；Pi 既有调用直接复用；说明同步更新。 | 不包含安装刷新或全局文件分类迁移。 |

## Target
- [x] T1: 所有 SOP 发现入口递归扫描分类目录、跳过 references 目录、仅识别具有非空 name description when_to_use 字符串的 Markdown，并保留项目优先于用户优先于内置的覆盖关系及同源重名诊断

## Result

- T1: 直接运行临时目录场景确认递归发现、references 排除、三项非空字符串校验、符号链接排除、项目覆盖用户及内置、同源冲突诊断和冲突不回退；摘要与加载器名称一致；真实目录 42 个用户 SOP 正常加载。Pi 调用 loadSops，Hooks 保持原脚本入口。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 局部 SOP 发现规则统一，影响仅限只读候选与摘要生成。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/recursive-sop-discovery/evidence/eee506213cc8a5c78b076bbd014f1e585f19a771fa69ac9804b187659222effe.json#eee506213cc8a5c78b076bbd014f1e585f19a771fa69ac9804b187659222effe
- Evidence: Execution Log 001；临时目录直接运行结果、真实摘要输出、语法检查及 Skill Quality PASS。
- Result clarity: 用户接受上一轮完整发现规则并要求实现，未改变文件布局或评分。
- Bounded impact: 两种脚本入口共用 loadSops，Pi 已直接消费同一加载器，Hooks 入口保持兼容。
- Low risk: 只读本地文件及输出摘要，出错跳过并报告；无用户数据写入和远程副作用。
- Sufficient verification: 临时目录行为观察覆盖关键发现和拒绝路径、跨来源覆盖及同源冲突；真实目录 42 项成功；语法和 Skill Quality 通过。未运行测试套件。
- Task fingerprint: f470e8cadb9edc2006dddba9ecdba619787cea15d4416a9b062a67e4b7317b6a

## Verification

- Passed: 最终 git diff --check 和 check-evidence 均通过，三个变更文件与快照一致；自评与运行观察一致。未重启 Harness 或移动全局 SOP。
```

## 范围

```
仅修改 agent-sops 包的发现实现与入口说明。不移动全局 SOP，不修改用户级 SOP，不变更候选评分规则。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "所有 SOP 发现入口递归扫描分类目录、跳过 references 目录、仅识别具有非空 name description when_to_use 字符串的 Markdown，并保留项目优先于用户优先于内置的覆盖关系及同源重名诊断"
  }
]
```
