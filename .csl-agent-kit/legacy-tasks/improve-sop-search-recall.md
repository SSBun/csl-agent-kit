---
legacy: true
task_id: improve-sop-search-recall
reason: historical
source_sha256: 2379629f5c5ee5a01627fa5021cc3f0cadaa795bd2537e4502e17b06ef414855
---

# 提高 SOP 显式搜索召回率

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-13 10:49)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/improve-sop-search-recall/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/improve-sop-search-recall/original.md)

```
# 提高 SOP 显式搜索召回率

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-13 10:49) |
| Kind | Task |

## Scope

调整 Pi 的显式 `sop_search` 与 SOP 检索元数据。保留现有目录解析、优先级和自动候选行为。交付第 1、2 项优化。

## Target
- [x] T1: 显式搜索能用忽略大小写的完整名称词项找到 SOP，完整 SOP 名称优先，现有自动候选仍采用自己的触发阈值。
- [x] T2: SOP 的完整描述与可选中英文别名可用于检索，现有 SOP 仍可按当前目录和优先级正常查找。

## Plan

1. 在现有共享匹配器内为显式查询增加名称、描述和别名匹配。按显式线索强度排序，再用任务、操作和文件线索排序。
2. 说明可选别名格式并补工具入口回归。用实际 MyTwitter 目录和临时 SOP 验证结果，再核对自动候选、优先级、类型和 Skill Quality。

## Execution Log

### 001 — 确认实现范围

用户确认两项优化及既有约束。共享 `searchSops` 同时服务主动查询、消息 Hook 和文件读取。只让 `sop_search` 为显式 `query` 启用新增匹配方式，沿用自动候选和仅任务、路径线索的既有逻辑。

### 002 — 实现并用实际目录复核

显式查询按名称、别名和描述词组增加候选，使用原有分数处理同优先级结果。完整原名仍按原入口精确解析，名称和短语统一大小写、宽度及分隔符。补充可选别名文档和工具入口回归覆盖。用当前源码注册工具并查询实际 MyTwitter 目录，`mvp`、`Mvp`、`MVP`、全角 `ＭＶＰ` 和 `high-follower` 都将 `x-mvp-user-discovery` 排第一，`dmg` 返回两份明确相关的 SOP，`vp` 为空。临时项目验证中英别名、中文描述短语及同名覆盖。自动模式中上述短词结果与诊断时一致，重复查询的 `onlyNew` 仍过滤已提示项。`agent-sops` Skill Quality 通过且无警告，Node 语法和差异检查通过。

### 003 — 核对兼容入口和类型

定向 TypeScript 无输出并成功退出。额外调用验证仅任务线索仍可返回签名 SOP，文件路径查询仍能使用 `globs`，第一次自动文件候选识别 `MonitoredDecoder`，重复读取被去重。无参数目录分页按 12 条推进。完整名称的空格变体和含强相邻操作线索的 `mvp` 查询仍将项目 SOP 排第一。回归测试文件做了语法检查，本轮未运行单元测试。

## Task Summary

**显式 SOP 检索** [Pi 扩展](../../../pi/) 开启显式查询模式，保留任务和文件线索及分页行为。

**SOP 模式与写作指引** [Agent SOPs](../../../skills/meta/agent-sops/) 增加大小写无关的名称词项、描述短语和别名匹配，并记录可选别名格式。

**回归覆盖** [Pi 工具回归](../../../tests/pi-context-hooks.test.mjs) 增加名称大小写、描述、中英文别名和部分词边界案例。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 显式搜索仍走现有入口、目录加载器和排序，新增匹配限定在带关键词的显式查询。 | 尚无影响本次目标的已知限制。 |
| 稳定性 | A | 实际目录与临时项目覆盖主要行为、同名覆盖、自动提示、任务线索、分页和去重，类型、语法和 Skill Quality 通过。 | 使用当前源码注册的工具处理函数。未运行单元测试或重载用户会话。 |
| 完整性 | S | 确认的两个检索目标均有可见结果和格式文档，现有无参分页入口仍可浏览。 | 中文别名效果使用临时 SOP 核对，实际 MyTwitter SOP 沿用自身元数据。 |

## Result

- T1: 当前 sop_search 实际查询 MyTwitter 有效目录，mvp、Mvp、MVP、全角 MVP、完整名称和空格分隔的完整名称均将 x-mvp-user-discovery 排首；dmg 返回两条，vp 无结果。自动搜索、文件提示、任务线索、分页和 onlyNew 各用原入口复核，结果符合原行为。
- T2: 实际目录的 high-follower 由 description 命中；隔离目录的 Popular Accounts、查找高影响力账号和行业专家分别命中英文别名、中文别名和中文描述。项目 SOP 覆盖同名用户 SOP，隐去用户别名，无效别名值不影响加载。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 变更限于只读本地 SOP 的显式查询匹配。已有目录、权限和自动入口保持原路径，结果可由工具调用直接观察。
- Snapshot: SHA256 pi/lib/sop-discovery.ts a6c9d4cca78e979fb111b185472da3624387837104b29bfcd270ba4ab4a09503; skills/meta/agent-sops/scripts/sop-candidates.js af52334afb669009b05f896432cbb9b14a72ad013702953ef2781c69e542cc98; skills/meta/agent-sops/SKILL.md 5ab37514894750914b9a7feaf92ff1852113d8ed2156aba5b26a9d0d648be179; skills/meta/agent-sops/references/sop-maintenance.md 833868273365d663ad3a2a969728e7fe726789ffb5f697ac82d45059a8f58af8; tests/pi-context-hooks.test.mjs b3ebb6624983a1890ed153e0e6fd8f11985e686afa0e40ac1fa7f20204e60f2f.
- Evidence: Execution Log 002–003 中的实际目录和隔离目录工具输出、类型、语法与 Skill Quality 检查。
- Result clarity: 已确认大小写一致的名称查询、描述与别名查询、完整名优先和自动触发行为。
- Bounded impact: 只有 Pi 主动查询传入启用参数，自动消息和文件调用保留默认模式，沿用有效目录及分页。
- Low risk: 只读工具排序，修改范围可逆，未更改配置、发现作用域、权限或用户 SOP。
- Sufficient verification: 实际和临时目录的工具执行覆盖全部目标及兼容入口，定向 tsc、Node 语法、差异与 Skill Quality 均通过。未运行单元测试。
- Task fingerprint: 96b7aab42e65e2d747bb03bc0578d953084e964c97a2de652b0f8bb3f77e869e

## Verification

- Passed: 五个变更文件的 SHA256 与已检查快照逐项一致，任务同步和记录检查通过。
```

## 范围

```
调整 Pi 的显式 `sop_search` 与 SOP 检索元数据。保留现有目录解析、优先级和自动候选行为。交付第 1、2 项优化。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "显式搜索能用忽略大小写的完整名称词项找到 SOP，完整 SOP 名称优先，现有自动候选仍采用自己的触发阈值。"
  },
  {
    "id": "t2",
    "description": "SOP 的完整描述与可选中英文别名可用于检索，现有 SOP 仍可按当前目录和优先级正常查找。"
  }
]
```
