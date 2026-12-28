---
legacy: true
task_id: fix-agent-hooks-unit-test-regressions
reason: historical
source_sha256: c1245d4e85369c87eea4c0f5c36a5623d1a1fc8c38d09f2a665a3885acc02166
---

# 修复 Hook 单元测试的既有失败

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 11:06)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-agent-hooks-unit-test-regressions/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-agent-hooks-unit-test-regressions/original.md)

```
# 修复 Hook 单元测试的既有失败

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 11:06) |
| Artifacts | [Artifacts](../artifacts/fix-agent-hooks-unit-test-regressions/) |
| Kind | Task |

## Target
- [x] T1: 脚本退出映射、内置文件链接与 Git 调用的测试符合当前 Hook 行为，并保留关键提交拦截检查。
- [x] T2: 完整 test:agent-hooks 通过，包含两条 Task Target P0。

## Plan

1. 隔离脚本状态测试的分发，更新链接断言和 Commit Guard 的调用分组。
2. 跑完整 Hook 套件并核对独立的宿主 Hook 测试。

## Execution Log

### 001 — 修复主套件并复现 Pi 夹具失败

脚本状态测试只分发到被测规则，规则注入测试改验现行链接文本，将十条无显式提交的调用移到放行组。完整 `test:agent-hooks` 125 项通过，两条目标确认 P0 均通过。独立 iTermate 测试 7 项通过。Pi Hook 测试 5 项通过、2 项失败，根因为三个模拟 `before_agent_start` 用户事件没有现行 `messageType: "user"` 字段。已对照安装的 Pi 1.10.0 事件声明和事件构建逻辑。补齐模拟事件及其中已过时的启动契约断言。

### 002 — 四个 Hook 测试文件全部通过

Pi 用例使用现行用户事件，链接断言核对 `file:///`，启动契约断言跟随分阶段入口与统一记忆协议。独立 Pi Hook 测试 7 项通过。合并执行 `agent-hooks`、`commit-guard`、`itermate-codex-hooks`、`pi-context-hooks` 共 139 项通过，零失败和跳过。两条目标确认 P0、空命令拦截和暂存标记检测均通过。三份修改的测试文件通过语法检查，`git diff --check` 通过。

## Task Summary

**Hook 单元测试** [tests](../../../tests/) 隔离脚本退出测试的分发范围，对齐链接提示、Git 调用分类和 Pi 用户事件形状。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用现有 Hook 分发筛选及断言，三份测试文件内修复。 | 无新增依赖。 |
| 稳定性 | S | 四个 Hook 测试文件合并运行 139 项全部通过，保留拦截和注入顺序断言。 | 本次验证使用本机 Node 22 和模拟宿主事件。 |
| 完整性 | S | 主套件 125 项、独立 Pi 和 iTermate 各 7 项，通过且包含两个 P0。 | 本次任务范围为 Hook 单元测试。 |

## Result

- T1: 已隔离状态映射用例，更新链接断言并重新归类十个 Git 调用。Pi 夹具使用现行用户事件。显式提交、暂存标记与空命令拦截用例均通过。
- T2: test:agent-hooks 125 项通过，两条 P0 均通过。四个 Hook 测试文件合并执行 139 项通过，无失败或跳过。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 改动限定在既有测试夹具和断言，按当前可执行规范验证。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-agent-hooks-unit-test-regressions/evidence/4b06bea292cffc896e7f1b703ad9ceea06a7dfddb67dae1cd98c327fff15659d.json#4b06bea292cffc896e7f1b703ad9ceea06a7dfddb67dae1cd98c327fff15659d
- Evidence: 执行日志 001–002，主套件和四文件合并测试输出。
- Result clarity: 验收要求为 Hook 单元测试全部通过。
- Bounded impact: 三份测试文件，使用现有 Hook 分发和宿主夹具。
- Low risk: 测试改动可逆，无运行代码变更；实际提交拦截测试仍通过。
- Sufficient verification: 139 项单元测试全通过，三份测试文件语法及差异检查通过。
- Task fingerprint: 7de10fa69bcce0c13a40b70eb75c15f8ffca3522fff8ef3c05ad02337792b1e5

## Verification

- Passed: 内容快照绑定，四个测试文件合并通过，差异检查再次通过。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "脚本退出映射、内置文件链接与 Git 调用的测试符合当前 Hook 行为，并保留关键提交拦截检查。"
  },
  {
    "id": "t2",
    "description": "完整 test:agent-hooks 通过，包含两条 Task Target P0。"
  }
]
```
