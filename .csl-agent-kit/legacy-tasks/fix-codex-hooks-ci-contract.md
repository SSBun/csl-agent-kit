---
legacy: true
task_id: fix-codex-hooks-ci-contract
reason: historical
source_sha256: 26c267b8a185999ba798d68b8345859ab6d808d7dcf25bfc53a49cedc37cf6d9
---

# 修复 Codex Hook 配置与 CI 契约冲突

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 18:43)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-codex-hooks-ci-contract/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-codex-hooks-ci-contract/original.md)

```
# 修复 Codex Hook 配置与 CI 契约冲突

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 18:43) |
| Artifacts | [Artifacts](../artifacts/fix-codex-hooks-ci-contract/) |
| Kind | Task |

## Plan

1. 依据 Codex 官方插件加载规则核对配置，修正不再成立的测试契约。
2. 验证语法、配置引用与当前断言的一致性，保留不运行测试的边界。

## Execution Log

### 001 — 官方加载规则确认

用户已接受修复目标。官方文档 https://developers.openai.com/plugins/build/plugins 明确支持兼容清单 .codex-plugin/plugin.json 中的 hooks 路径数组；显式声明取代默认 hooks/hooks.json 发现，因此共享配置和 Codex 专属生命周期配置都需列出。当前配置合法，应修正测试，而不是删掉第二个 Hook 入口。Codex 可执行文件在当前 PATH 不可用，不能验证真实宿主加载；本次按已确认边界不运行测试。JavaScript 无对应 code-style 语言参考，沿用目标文件的 node:assert 与局部测试风格。目标测试文件已有两处其他工作产生的变更，保持不动。

### 002 — 测试契约更新及静态核验

已将“不允许 hooks 字段”改为显式校验两份清单路径，并读取每个文件检查 hooks 为非空、非数组对象，保留其余原断言。node --check tests/cli-install-output.test.js 与 git diff --check 通过。配置读取确认共享配置包含 10 类事件、15 个处理器，专属配置包含 Interrupt、SessionEnd 两类事件、2 个处理器，分发脚本存在。无运行时、清单及 Hook 源码改动；同文件既有两处其他任务改动保留。未运行任何测试或项目检查入口，未提交或推送。

## Task Summary

**CLI 安装契约检查**：[tests](../../../tests/) 更新 Codex 插件测试名称与断言，要求同时声明共享 Hook 和生命周期 Hook 配置，并确认配置文件可解析为非空事件表。保留原有技能路径、市场根路径、命令环境变量及旧目录排除检查。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 仅修改已有测试的一处名称与过时断言，未改插件运行时、Hook 文件或依赖。 | 无已知实质缺口。 |
| 稳定性 | A | 官方文档支持路径数组；静态读取两份 JSON，分别发现 10 类共享事件与 Interrupt、SessionEnd 两类专属事件；测试文件语法及 diff 检查通过。 | 未运行测试或真实 Codex 加载，不能宣称远程 CI 已恢复；当前 PATH 无 Codex CLI。 |
| 完整性 | A | 已移除触发指定 CI 失败的旧契约，准确校验必要入口并保留全部运行时配置。 | 按已接受边界仅做静态验证；测试及远程 CI 结果待执行验证。 |

## Target
- [x] T1: Codex 插件 Hook 声明与目标宿主加载规则一致，保留所需生命周期接入，并使相关测试契约与配置一致。

## Result

- T1: 官方插件文档确认兼容清单支持 hooks 路径数组；保留当前双配置声明，将旧 absence 断言替换为双路径及非空事件表检查。静态读取两份 JSON 与分发脚本正常，node --check 和 diff --check 通过。未运行测试、真实宿主或远程 CI。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 局部修正测试契约，无生产逻辑、权限或生命周期行为变更。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-codex-hooks-ci-contract/evidence/4233ac7d43c0b40d0f79711b0a0be5ca3c2e1a93b264fb630d56d2ab7fd41d95.json#4233ac7d43c0b40d0f79711b0a0be5ca3c2e1a93b264fb630d56d2ab7fd41d95
- Evidence: T1、Execution Log 001/002；官方文档 https://developers.openai.com/plugins/build/plugins 。
- Result clarity: 已证实 hooks 数组受支持且显式配置替代默认发现，测试应保留双入口契约。
- Bounded impact: 仅同一个测试的名称和过时断言修改，保留原有其他检查及同文件既有变更。
- Low risk: 不改 Hook 加载、信任、执行或数据处理，改动可逆。
- Sufficient verification: 文档对照、双 JSON 解析及事件清点、语法与差异检查通过；按目标边界未运行测试，不声称 CI 已通过。
- Task fingerprint: 481ad59d8c69b107a0bd2dabeb58f68fed87be3f0162f6f4638dd5126370942d

## Verification

- Passed: 四文件快照固定；再次 node --check 与 git diff --check 通过，运行时配置保持原样。未提交或推送。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Codex 插件 Hook 声明与目标宿主加载规则一致，保留所需生命周期接入，并使相关测试契约与配置一致。"
  }
]
```
