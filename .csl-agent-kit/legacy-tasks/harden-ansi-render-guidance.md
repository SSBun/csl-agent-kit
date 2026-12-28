---
legacy: true
task_id: harden-ansi-render-guidance
reason: historical
source_sha256: b3847b69c1615dbe5960aa21750b1e139fd5b7d87775348b7ca53960006a34c0
---

# 为 Task Target 渲染增加标准样例与字面转义拦截

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-30 18:21)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/harden-ansi-render-guidance/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/harden-ansi-render-guidance/original.md)

```
# 为 Task Target 渲染增加标准样例与字面转义拦截

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-30 18:21) |
| Kind | Task |

## Target
- [x] T1: Task Target 彩色渲染规范包含标准样例与字节级判定规则，且样例不会被误当可复制文本
- [x] T2: render_ansi 对字面 \u001b、\x1b、\033 输入直接报错并给出正确传法
- [x] T3: 合法 ANSI 输入、SGR 白名单、长度上限与 Markdown 回退行为保持不变
- [x] T4: 记录变更内容与验证证据

## Plan

1. 在共享 Task Target 协议中补充字节级样例与字面转义判定。
2. 让 `render_ansi` 对字面转义失败并说明正确传法。
3. 用真实模块做行为验证，并跑受影响的 Skill 质量检查。

## Execution Log

### 001 — 定位与根因

`skills/meta/csl-tasks/shared/protocols/task-target-alignment.md` 的配色规范已要求传真实 ESC，但 `pi/extensions/csl-ansi.ts` 只校验非 SGR 控制字符，字面 `\u001b` 文本不含控制字符，因此校验通过并被原样输出，问题被静默吞掉。

### 002 — 实施

协议新增两条：字节级标准样例（`0x1B` 起始、粉色标题完整序列）与字面转义判定，并说明样例仅用于校对。扩展在 `validateAnsi` 入口对 `\u001b`、`\x1b`、`\033` 三种字面写法直接抛错，错误消息说明应传真实 ESC。CHANGELOG 的 Unreleased 记录该变更。

## Task Summary

**Task Target 渲染协议**（`skills/meta/csl-tasks/shared/protocols/task-target-alignment.md`）：Color Rendering 章节新增标准样例与字节级判定，明确样例不可逐字复制、出现字面转义即为错误。

**ANSI 渲染扩展**（`pi/extensions/csl-ansi.ts`）：`validateAnsi` 增加字面转义 fail-closed 校验，报错给出正确传法。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 仅新增 14 行：一条校验、一段文档、一条变更记录，未引入新依赖或配置 | 文档样例以字节描述呈现，读者需要自行核对而不是直接复制 |
| 稳定性 | A | 用 Node 类型剥离加载真实扩展模块，5 个用例全部符合预期；三个受影响 Skill 的质量检查仅剩既有上下文预算警告 | 未运行项目测试套件；未验证 TUI 实际渲染画面 |
| 完整性 | A | 目标中的样例、字节判定、拦截与回退均已交付 | 未覆盖其它宿主的 ANSI 渲染实现 |

## Result

- T1: 协议 Color Rendering 章节新增字节级样例（0x1B 起始、粉色标题完整字节序列）与“样例不可逐字复制”说明
- T2: 加载真实扩展模块测试：字面 \u001b、\x1b、\033 三种输入均抛错并返回正确传法提示
- T3: 同一测试中真实 ESC 载荷与纯文本载荷均正常返回；SGR 白名单、上限与文档回退说明未改动
- T4: Execution Log 001-002 记录根因与改动；git diff 显示三文件共 14 行新增
- Review gate: Skipped — R1 四项依据齐备，用户未要求独立审查
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 仅新增一条输入校验与一段协议说明，共 14 行，无跨组件影响
- Snapshot: diff:pi/extensions/csl-ansi.ts+protocol+changelog@14lines
- Evidence: Execution Log 001-002 与 5 个用例的真实模块测试
- Result clarity: 行为已定义：三种字面转义写法一律拒绝，其余输入路径不变
- Bounded impact: 只作用于 render_ansi 的输入校验与协议文档，三个消费者 Skill 质量检查无新增失败
- Low risk: 误拒仅限含这些字面序列的文本，错误消息直接给出改法，且文档保留 Markdown 回退
- Sufficient verification: 以 Node 类型剥离加载真实扩展模块，5 个用例 3 拒绝 2 通过；skill-quality 三个包仅既有上下文预算警告
- Task fingerprint: 15e4f3d6c4fbd759d272023d65ba41c96e6b91ccc88e550ff6bdfc68088ec89b

## Verification

- Passed: 真实模块 5 用例全部符合预期；git diff 显示三文件 14 行新增；SKILL 质量检查无失败
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Task Target 彩色渲染规范包含标准样例与字节级判定规则，且样例不会被误当可复制文本"
  },
  {
    "id": "t2",
    "description": "render_ansi 对字面 \\u001b、\\x1b、\\033 输入直接报错并给出正确传法"
  },
  {
    "id": "t3",
    "description": "合法 ANSI 输入、SGR 白名单、长度上限与 Markdown 回退行为保持不变"
  },
  {
    "id": "t4",
    "description": "记录变更内容与验证证据"
  }
]
```
