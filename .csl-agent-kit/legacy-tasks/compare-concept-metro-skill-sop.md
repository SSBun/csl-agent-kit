---
legacy: true
task_id: compare-concept-metro-skill-sop
reason: historical
source_sha256: 674443d7d02727f31473bdc33e3cdc43c297795b40394c09d5baa51469a0495a
---

# 比较概念地铁的 Skill 与 SOP 定位

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-03 14:42)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/compare-concept-metro-skill-sop/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/compare-concept-metro-skill-sop/original.md)

```
# 比较概念地铁的 Skill 与 SOP 定位

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-03 14:42) |
| Kind | Task |

## Execution Log

### 001 — 定位比较完成

已核对 agent-sops 技能、sop-candidates.js、Pi formatTriggerContext、README 的标准技能发现说明与现有 concept-metro。SOP 支持流程与规则两类，正文按需读取，同名按项目优先于用户优先于内置覆盖；候选由名称、when_to_use 和 globs 评分筛选，属于提示而非执行保证。Skill 同样可由语义需求触发，不以有无脚本或是否手动调用区分。建议：希望成为讲解任务的默认方法时选内置规则 SOP；希望保留明确可选教学模式时选 Skill。未移动或修改交付文件，未执行测试。

## Task Summary

本任务仅作设计比较，未修改技能、SOP 或运行时代码。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 直接比较职责、发现、覆盖及适用场景，无新增机制。 | 无已知实质缺口。 |
| 稳定性 | A | 当前规范与 SOP 加载和提示代码交叉核对。 | 未运行跨宿主行为实验，不能保证自动命中。 |
| 完整性 | S | 给出 Concept Metro 的条件化建议与不重复维护原则。 | 未执行迁移，当前请求仅比较。 |

## Target
- [x] T1: 基于当前项目的发现加载与职责设计，比较 Skill 和 SOP，并给出 Concept Metro 的定位建议；不修改技能或 SOP

## Result

- T1: 对照当前 agent-sops 规范、候选加载器与 Pi 注入入口完成比较：Concept Metro 作为默认讲解规则适合内置 SOP，作为可选模式适合 Skill；未修改技能或 SOP。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 只读设计比较，无交付文件改动。
- Snapshot: owner-attested:no-deliverable-change; agent-sops/SKILL.md, sop-candidates.js, pi/extensions/csl-context-hooks.ts formatTriggerContext, README.md, concept-metro/SKILL.md inspected in current workspace
- Evidence: Execution Log 001 记录当前入口与范围。
- Task fingerprint: b92e11b9bcd30f47f46375f781e1038569ef83402a2510bb110d8213c68f4b6d

## Verification

- Passed: 已核对规范和加载代码的一致性，区分候选提示与实际执行，不宣称跨宿主自动触发已验证；未运行测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "基于当前项目的发现加载与职责设计，比较 Skill 和 SOP，并给出 Concept Metro 的定位建议；不修改技能或 SOP"
  }
]
```
