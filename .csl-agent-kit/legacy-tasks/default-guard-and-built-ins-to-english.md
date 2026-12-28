---
legacy: true
task_id: default-guard-and-built-ins-to-english
reason: historical
source_sha256: 0081db70032af530cd74d6446783f38dfdc5611c1e754e183a254e8e54c2a38c
---

# 将 Guard 创建提示改为英文并设置全局语言默认值

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 10:29)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/default-guard-and-built-ins-to-english/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/default-guard-and-built-ins-to-english/original.md)

```
# 将 Guard 创建提示改为英文并设置全局语言默认值

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 10:29) |
| Kind | Task |

## Target
- [x] T1: 截图中的 Guard 名称输入框以英文显示名称、后续必填项和默认五分钟检查间隔。
- [x] T2: 用户级全局规则在未指定语言时要求内置内容及应用默认文案使用英文，用户所指定的语言优先。

## Execution Log

### 001 — 修改及核验

将截图中 Guard 创建输入框的名称、待配置项和默认检查间隔改为英文。用户级 Agent Rules 新增一条默认英文规则，明确用户指定语言时采用该语言。以原权限原子写入规则文件。隔离 Pi 1.9.0 实际打开输入框并验证整行显示，取消后未创建 Guard。规则注入器确认内置、用户、项目顺序，以及新规则只出现一次。TypeScript 与差异格式检查通过。未运行项目测试套件。

## Task Summary

**Pi Guard**（[Pi 扩展](../../../pi/extensions/csl-guard.ts)）用英文显示创建输入框的默认文案。

**全局 Agent Rules**（[用户级规则文件](file:///Users/caishilin/.csl-agent-kit/agent-rules.md)）为内置内容和应用默认文案增加英文默认值。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 仅更改一条界面字符串和新增一条规则。 | 范围为截图中的创建输入框和全局规则。 |
| 稳定性 | S | 实际 Pi SDK 隔离观察、类型检查、规则合并逐字核验通过。 | 当前 Pi 会话仍使用已加载的内容。 |
| 完整性 | S | 英文文案完整显示，用户级规则在真实注入器输出中出现一次。 | 未重启正在运行的会话。 |

## Result

- T1: 实际 Pi 1.9.0 创建输入框渲染完整英文文案，涵盖名称、后续配置与五分钟间隔，按 Esc 可取消。
- T2: 用户级有效规则文件新增一条默认英文规则，规则注入脚本实际输出确认三层合并顺序、新条目唯一、用户指定语言优先。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 一条界面文案和一条全局默认语言规则，行为改动与验证范围明确。
- Snapshot: sha256:8d424e664d122426cd8fa3319ca3688ad9543efda0705e2f3fe6a85ed54c006f/2285933c8d3e3f7f1bc71d492cecd53305cab87a16a7f152cbf014cb0d19ac45
- Evidence: 实际 Pi 创建对话，真实 hook 注入合并，TypeScript 和差异格式检查。
- Result clarity: 截图中唯一中文输入框标签及全局规则目标均有明确文本。
- Bounded impact: 一条现有输入框字符串和用户级规则的追加。
- Low risk: 纯文案及可逆语言默认值，沿用现有规则加载与窗口行为。
- Sufficient verification: 隔离实际 TUI 核对整行英文，真实规则注入输出核对顺序及完整文本。
- Task fingerprint: 7210c02415ce7e64ef5207a41337b303eee333002b15a5c5532328acac380c7a

## Verification

- Passed: 实际 Pi 1.9.0 渲染通过，取消未创建 Guard。TypeScript、规则合并和差异格式均通过。未运行项目测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "截图中的 Guard 名称输入框以英文显示名称、后续必填项和默认五分钟检查间隔。"
  },
  {
    "id": "t2",
    "description": "用户级全局规则在未指定语言时要求内置内容及应用默认文案使用英文，用户所指定的语言优先。"
  }
]
```
