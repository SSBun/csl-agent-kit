---
legacy: true
task_id: archive-deliberate-adversarial-review
reason: historical
source_sha256: dda00db85eb0d77c143ea8b2d552bf6c18bb31bc428b90afab3b25a58dc3f919
---

# 停用并归档 deliberate 和 adversarial-review

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-03 14:46)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/archive-deliberate-adversarial-review/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/archive-deliberate-adversarial-review/original.md)

```
# 停用并归档 deliberate 和 adversarial-review

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-03 14:46) |
| Artifacts | [Artifacts](../artifacts/archive-deliberate-adversarial-review/) |
| Kind | Task |

## Target
- [x] T1: deliberate 与 adversarial-review 已停用，不再作为活动技能被发现或分发
- [x] T2: deliberate、adversarial-review 与已停用的 analyze-project、release、zhihu 均完整保留在现有 deprecated 目录，必要的活动引用已处理；不新建 archive 目录

## Scope

仅调整当前仓库的技能归档、发现入口和必要引用；保留 task-review 与普通审查机制，不修改历史任务、历史报告或仓库外技能。

## Plan

1. 核对现有 deprecated 技能和各宿主的发现、分发入口。
2. 将两个活动技能移至 deprecated，修复必要的清单和路径引用。
3. 运行 Skill Quality、静态发现与分发检查和 diff 检查；不运行测试套件。

## Decisions

- 用户已确认五个技能的归档范围，并明确使用现有 deprecated 目录。
- 原有三个 deprecated 技能留在原位，不重复搬移。

## Execution Log

- 已将 deliberate 的7个文件、adversarial-review 的11个文件移入 deprecated；现有 analyze-project 5个文件、release 1个文件、zhihu 12个文件保留原位。
- 五个包均添加 internal 元数据与停用说明；仅修复 adversarial-review 的一个跨目录链接。对迁移前36个文件逐项核对：文件集合一致，除声明的元数据、停用说明及链接修复外，字节摘要均保持一致。
- 已调用 Pi 命令注册入口观察实际发现：五个停用技能均未注册，task-review 仍注册。核对 Claude 清单全部路径可解析；Codex/Cursor/Pi 的发现根保持 skills。
- npm pack --dry-run --ignore-scripts 清单无 deprecated 技能，包含 task-review。七个受影响技能包质量检查0失败；6个包有上下文预算警告，task另有行数警告，未为消除警告删除归档正文或任务规则。
- tests/task-files.test.mjs 仅更新五处旧资源读取路径，node --check 通过；git diff --check 通过。未运行单元测试或项目测试套件，未刷新当前会话或仓库外安装副本。

## Task Summary

使用现有 deprecated 统一保留五个停用技能。移除 Claude 的两个技能入口及一个关键词，删除 README 活动清单中的两个条目并增加归档导航；task 与 task-review 明确禁止从归档启动。保留普通审查与历史 Approved 兼容含义，未修改任务核心、历史任务、历史报告和仓库外技能。修正既有测试资源路径，没有增加测试或依赖。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 复用 deprecated，直接移动两个包；其余三包原位保留，无新禁用机制、依赖或目录体系。 | 未发现与本目标有关的多余实现。 |
| 稳定性 | A | 36个原文件内容保真核对、Pi实际注册观察、Claude路径核对、npm分发预览、Skill Quality及语法检查均通过。 | 未运行测试套件；已有会话可能缓存旧列表，宿主热刷新和仓库外副本不在本次范围。 |
| 完整性 | S | 五个停用包统一位于 deprecated，必要入口及引用更新，task-review仍可发现，未创建archive目录。 | 保留历史兼容名称；没有将旧会话已刷新或外部安装副本已升级作为完成条件。 |

## Result

- T1: Pi实际命令发现无五个停用技能且保留task-review；Claude有效清单无两个停用入口，npm分发预览无deprecated。
- T2: 五包统一位于现有deprecated；36个原文件经摘要校验保留，只有声明的标记、说明和链接修复；没有新建archive，活动引用已同步。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 有界、可逆的包归档与清单维护；发现算法、任务核心及普通审查机制不变。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/archive-deliberate-adversarial-review/evidence/5f1d51cf4b8cc214415db95cb62cfbf22041eb2b6e26395b0213bac13a3c515c.json#5f1d51cf4b8cc214415db95cb62cfbf22041eb2b6e26395b0213bac13a3c515c
- Evidence: 本任务Execution Log与Self Assessment：七包质量门0失败，Pi入口观察、npm预览、文件保真、语法和diff检查通过。
- Result clarity: 用户已确认五包范围并明确使用deprecated，不新建archive。
- Bounded impact: 直接发现及分发入口均已检查；仅包位置、清单、停用说明和现有资源路径改变。
- Low risk: 全部文件保留，可逆移动；不改权限、任务核心和普通审查关卡。
- Sufficient verification: Pi命令注册、Claude路径、npm pack预览、36文件摘要核对、Skill Quality、node --check、git diff --check；未运行测试。
- Task fingerprint: 05dda19c7711d46cfe413160f150761953e1ce1f8cb506fb3aaaaae0430f5fbc

## Verification

- Passed: 最终diff检查通过，60路径内容身份由托管快照核对；已核实完成条件及Self Assessment，披露质量警告和当前会话缓存限制。
```

## 范围

```
仅调整当前仓库的技能归档、发现入口和必要引用；保留 task-review 与普通审查机制，不修改历史任务、历史报告或仓库外技能。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "deliberate 与 adversarial-review 已停用，不再作为活动技能被发现或分发"
  },
  {
    "id": "t2",
    "description": "deliberate、adversarial-review 与已停用的 analyze-project、release、zhihu 均完整保留在现有 deprecated 目录，必要的活动引用已处理；不新建 archive 目录"
  }
]
```
