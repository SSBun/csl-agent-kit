---
legacy: true
task_id: internal-evals
reason: historical
source_sha256: a94fab465e21efbbc651392a78c7055c42ba81f9565fe39615db412396cb3846
---

# 将技能质量检查重构为仓库内部 Evals 系统

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 14:19)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/internal-evals/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/internal-evals/original.md)

```
# 将技能质量检查重构为仓库内部 Evals 系统

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 14:19) |
| Artifacts | [Artifacts](../artifacts/internal-evals/) |
| Kind | Task |

## Target
- [x] T1: 内部统一管理技能检查、评估契约生成、单元测试和效果评估，停止分发内部技能，不新增 skill-creator。

## Plan

沿用 evals/skills 和项目相对链接。迁移确定性检查，按技能与既有触发、行为样本生成可复现契约。单独运行获授权单元测试，使用独立观察记录评分。核对包隔离、入口与错误路径。

## Result

- T1: 项目内部 csl-evals 统一检查、契约、单元测试与效果评分。18 个包静态检查无失败，9 项预算警告。合成记录 57 项识别 41 项不匹配，缺失记录拒绝；npm 预览 15 个内置技能。未运行单元测试或效果模型。
- Review gate: Passed — 独立审查检查 40 个条目与项目链接，无阻断项。已核对评分证据、包边界与检查入口。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 变更包分发边界和项目质量门禁
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/internal-evals/evidence/c5fdf2a5dfb6ac907b203f90905f19d16e659e387cd369821360aae2c66795c8.json#c5fdf2a5dfb6ac907b203f90905f19d16e659e387cd369821360aae2c66795c8
- Evidence: T1
- Task fingerprint: 8186c4d693d5ed44d94f5d148b20883ef167a2ebf47a8e132a7a0e17f80fae19

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/internal-evals/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/internal-evals/evidence/c5fdf2a5dfb6ac907b203f90905f19d16e659e387cd369821360aae2c66795c8.json#c5fdf2a5dfb6ac907b203f90905f19d16e659e387cd369821360aae2c66795c8 | no blocking findings | c0c9e0b265c9e8c7a28078662ce923175437299fb3da457262f8e5c499448efb |

## Verification

- Passed: 复跑静态、合成评分和 npm 打包预览结果一致。以模拟 registerCommand 调用真实 Pi 扩展得到 14 个别名，无旧技能与内部技能。未执行单元测试、完整宿主或模型效果测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "内部统一管理技能检查、评估契约生成、单元测试和效果评估，停止分发内部技能，不新增 skill-creator。"
  }
]
```
