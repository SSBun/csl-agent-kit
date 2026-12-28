---
legacy: true
task_id: investigate-sop-search-recall
reason: historical
source_sha256: 58a5b7857dde6b9a099e2385d3971b18513fa92abf400aadfd3c2ced85877533
---

# 调查 SOP 主动搜索漏召回

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-13 10:36)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/investigate-sop-search-recall/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/investigate-sop-search-recall/original.md)

```
# 调查 SOP 主动搜索漏召回

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-13 10:36) |
| Kind | Task |

## Scope

调查截图所示的 MyTwitter 项目 SOP 与当前 Pi 主动搜索链路。交付诊断与改进建议，源码和 SOP 文件只读。

## Target
- [x] T1: 解释截图中 MVP SOP 未被主动搜索返回的原因或证据缺口，并基于可复核案例给出有优先级的召回改进与验收建议。

## Plan

1. 核对当前工具的目录、匹配、排序和过滤链路，并复核截图所指项目的 SOP 元数据。
2. 用本地只读查询隔离可能的原因，给出分层改进与验收建议。

## Execution Log

### 001 — 复现大小写敏感的漏召回

MyTwitter 的项目级目录正常加载 `x-mvp-user-discovery`。当前工作树中的共享匹配器对 `mvp` 和 `Mvp` 返回空，对 `MVP` 和完整 SOP 名返回该 SOP。`mvp` 文本得分为 2，低于最低分 5。只有输入中的全大写缩写会触发额外规则，名称中的 `MVP` 词项因此获得 4 分加分。中文查询「高影响力 X 账号」也为空，该短语出现在 SOP 正文，搜索评分当前只使用名称、适用条件和文件模式等线索。

### 002 — 核对工具结果与改进顺序

使用当前 `registerSopDiscovery` 注册的工具处理函数、最小 Pi 接口和真实 MyTwitter 目录。注入截图里的用户原句且无任务焦点时，先后的两个 `mvp` 查询复现截图输出。正对照 `MVP` 首次返回目标 SOP，再次以 `onlyNew: true` 查询才因去重返回空，随后 `onlyNew: false` 重新返回该 SOP。`high-follower` 只出现在目标的 `description` 中，仍查不到。短词诊断在同一有效目录中发现 `dmg` 返回零条，按 SOP 名称的完整词项可找到两条，按普通文本分数门槛 2 则会纳入四条。当前目录参数若直接设为 `MyTwitter/records`，项目 SOP 不进入目录，此为独立的根目录覆盖问题。历史截图会话使用的安装版本、任务焦点和目录未读回，复现针对当前工作树。

## Decisions

1. 首先让显式查询中的完整名称词项和别名具备独立的候选资格，统一大小写与连字符等分隔。完整名称优先，任务、操作和文件线索辅助排序。维持自动提示的独立阈值，避免把常见短词带入自动候选。空结果区分零匹配与全部已提示，结果显示命中的字段和词项。
2. 将 `description` 纳入搜索，补可选的中英别名及中文分词，再根据标注案例决定是否增加 Markdown 标题和有限正文的本地回退检索。继续限定于已通过优先级和元数据校验的 SOP 目录。
3. 用实录案例覆盖 `mvp` 大小写、`dmg`、`high-follower`、中文「高影响力账号」、同名覆盖、排除条件显示、任务线索、路径匹配和 `onlyNew`。标注预期 SOP，观测首次查询前三条的召回率、第一条准确率、无关查询空结果，以及自动提示新增噪声。区分目录来源、词项命中和会话过滤。

## Task Summary

本次为只读诊断，未修改搜索实现或 SOP 文件。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 用现有注册入口和搜索器读实际目录，正反对照定位阈值与大小写；建议优先改善强词项。 | 正文回退的具体设计留待标注案例评估。 |
| 稳定性 | A | 复现截图的两种响应，并通过首次、重复及显式重查隔离会话去重。 | 未读回截图会话的安装快照、焦点及目录，也未运行单元测试。 |
| 完整性 | S | 给出确认的根因、独立的元数据召回缺口、改进顺序与回归验收范围。 | 召回提升幅度需要修改后实测。 |

## Result

- T1: 用当前工作树的 sop_search 注册处理函数和真实 MyTwitter 目录复现两个 mvp 空结果；MVP 和完整名称命中，复查正对照隔离去重。共享匹配器说明最低分 5 与大小写加分差异，并验证 dmg、description 词项和中文正文短语的漏召回。改进顺序和验收查询保存在 Decisions；历史会话的安装与任务焦点未读取。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 用户请求的是现象诊断和改进建议，工作仅包含只读查询及规范任务记录。
- Snapshot: 无交付文件改动。Pi 入口 SHA256 9c8a8422d58ebcc85ec4921fb176c17377ce38a90710dcea79571e634fb0dae4；匹配器 7096b7b2814ce1bbfafd056de586a306a9f01e80e9bd8fbac64397e8f11bfa50；实际 SOP 6429a46fc2d2474e8b00983880b42db479eca6526a80fc134acb3dbc0722b395。
- Evidence: Execution Log 001–002 中实际工具调用、目录对照及词项分数；Decisions 保留改进顺序和可复核验收建议。
- Task fingerprint: 2a983bf3116e7f8317a5bea26dbf42fcdeccb45ce9c92271b9e48f292eae0c4b

## Verification

- Passed: 复核任务记录和三处实际调用依赖的 SHA256，与复现时一致；任务 check 和任务索引 diff --check 均通过。
```

## 范围

```
调查截图所示的 MyTwitter 项目 SOP 与当前 Pi 主动搜索链路。交付诊断与改进建议，源码和 SOP 文件只读。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "解释截图中 MVP SOP 未被主动搜索返回的原因或证据缺口，并基于可复核案例给出有优先级的召回改进与验收建议。"
  }
]
```
