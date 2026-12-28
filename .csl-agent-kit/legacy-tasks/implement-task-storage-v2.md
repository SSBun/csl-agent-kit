---
legacy: true
task_id: implement-task-storage-v2
proposal_id: task-system-v2
reason: historical
source_sha256: f554db2943f71e941893a69e6103cb6e2b3452536b0ef562526f50353476b04e
---

# Task System 2.0 文件存储首版

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 14:06)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/implement-task-storage-v2/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/implement-task-storage-v2/original.md)

```
# Task System 2.0 文件存储首版

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 14:06) |
| Artifacts | [Artifacts](../artifacts/implement-task-storage-v2/) |
| Kind | Task |

## Target
- [x] T1: 保存最终存储决策并关联主题，提供独立可运行的新版 JSON 任务与主题、任务图、历史事件和恢复入口，保护现有工作区数据。

## Plan

1. 将最终格式结论登记为主题资源，保留旧草案并标注已取代。
2. 新增独立 CLI 与存储层，显式初始化空工作区。使用受校验的 JSON、按需图、JSONL 历史和可重做事务。现有 CLI、Pi 面板与后台服务暂不切换。
3. 增加回归用例，执行允许的非测试校验和隔离示例操作，复核旧库拒写、恢复及权限边界。

## Execution Log

### 001 — 确定首版边界

现有运行时依赖 v1 标记和 Markdown 索引。当前仓库使用 Node CommonJS，无专门 JavaScript 样式参考。新入口沿用现有 CLI 规范，拒绝在旧库上初始化。用户未在本轮授权运行测试套件。

### 002 — 首版交付范围

主题资源索引登记文件存储决策并保留历史方案。独立命令实现 JSON 记录、图与步骤、规范、历史快照、追加事件、任务归属检查及事务重做。隔离 CLI 演示创建两个任务与主题，升级图、链接执行、读取版本 3 与计划 2、识别规范过期和版本冲突。当前项目被拒绝访问 v2。已写回归用例，未运行测试套件。未切换宿主，完成门禁与正式证据接收留到后续。

### 003 — 事件完整性与中断恢复

确认 TR-1。发布事务前流式校验事件格式、顺序、时间和记录版本。恢复时重新验证前缀摘要和尾部。另在临时工作区中断一次 CLI 修订，3 万步输入的进程在事务发布后退出 -9，recover 恢复版本 2，context 读取版本 2，事件 1 和 2 各一条，二次恢复无待办。未运行测试套件。

## Task Summary

**文件存储** [CLI](../../../bin/) 增加 tasks-v2 入口与记录校验、图、版本和恢复模块。

**设计决策** [主题资源](../topics/task-system-v2/resources/) 保存最终格式与示例，原草案标为已取代。

**回归用例** [测试](../../../tests/) 增加图、冲突、引用和中断场景。

## Self Assessment

| 维度 | 等级 | 依据和证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 复用现有 Node CLI，无新依赖 | 写入图时遍历当前任务图核对归属 |
| 稳定性 | A | 隔离 CLI 中断后恢复版本 2，重复恢复无待办 | 未覆盖所有中断点，不适用于生产切换 |
| 完整性 | A | 隔离 CLI 读写演示覆盖首版存储及执行引用 | 不包含迁移、执行调度和审批 |

## Topic

- Schema: task-topic/v1
- Reference: self:task-system-v2
- Repository: local
- Revision: 49f348d52752c560fe0aeffc5ca63a4497a0b7457ba4e9a51e984b049a3c9e57
- Applies: TS-02、TS-03、TS-04
- Mode: implementation

## Result

- T1: 主题关联与资源登记通过，Node 语法及隔离 CLI 创建、图切换、引用、过期提示和冲突拒绝已查。TR-1 修复后中断 3 万步修订并恢复版本 2，历史两条，重复恢复无待办。未运行单测。
- Review gate: Passed — 复审确认 TR-1 已修复，八个文件一致，无阻断问题。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 本地文件持久化和恢复协议
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/implement-task-storage-v2/evidence/a87938fec6d90eccd34a0249b551d646e20c7cfd4819d32125d3de26ea2936a7.json#a87938fec6d90eccd34a0249b551d646e20c7cfd4819d32125d3de26ea2936a7
- Evidence: T1 与日志 003
- Task fingerprint: c529b6bc24e22b2eaa497d6df8421156c33761366cc026f3de6689ec739021b8
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/implement-task-storage-v2/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/implement-task-storage-v2/evidence/d6be70830ee21f9c4e4de1a3edbb166b535c5bbf86c8d11018c0fb7dfbc666f5.json#d6be70830ee21f9c4e4de1a3edbb166b535c5bbf86c8d11018c0fb7dfbc666f5 | findings | c31abc4253863ee4cf360dd0fe31bbe8580015bfc39c42b70d16a8075dbf4131 |
| 02 | [Round 02](../artifacts/implement-task-storage-v2/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/implement-task-storage-v2/evidence/a87938fec6d90eccd34a0249b551d646e20c7cfd4819d32125d3de26ea2936a7.json#a87938fec6d90eccd34a0249b551d646e20c7cfd4819d32125d3de26ea2936a7 | no blocking findings | 880806b5c599c63aa39576699a875035985913ace12a14436486d6c8eacc4b0b |

## Verification

- Passed: 复核后语法、主题关联、快照和两份报告一致，CLI 隔离操作及一次中断恢复已核实，未运行测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "保存最终存储决策并关联主题，提供独立可运行的新版 JSON 任务与主题、任务图、历史事件和恢复入口，保护现有工作区数据。"
  }
]
```
