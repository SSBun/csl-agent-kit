---
legacy: true
task_id: fix-guard-message-rendering
reason: historical
source_sha256: 564ec5de475060d1b4cfec0428993129b683e0bfb2303e189ca83f80cc1fac70
---

# 修复真实 Guard 消息块和颜色与预览不一致

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-10 15:24)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/fix-guard-message-rendering/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/fix-guard-message-rendering/original.md)

```
# 修复真实 Guard 消息块和颜色与预览不一致

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-10 15:24) |
| Artifacts | [Artifacts](../artifacts/fix-guard-message-rendering/) |
| Kind | Task |

## Scope

修复真实 Guard 浮层消息块与已确认预览不一致的问题。保留 Signal rail 顶部、现有控制权限、模型选择和输入行为；不修改当前生产 Guard、不自动重启、不提交本轮源码改动。真实消息只展示公开正文与工具元数据，不读取私有 thinking。

## Target
- [x] T1: 真实 Guard 浮层与guard-preview共用消息块呈现，用户、助手、工具调用与结果、MCP及错误有一致的类型、颜色和详情层次；历史与实时输出均走该路径，限制长工具输出，保留Signal rail顶部和现有控制及输入行为。

## Plan

1. 复现单Markdown与预览独立着色的差异，恢复消息类型。
2. 让真实浮层和预览共用消息渲染组件，保留原生Markdown正文，限制工具详情长度。
3. 在隔离SDK、真实Guard进程及IPC验证实时消息、历史回放、颜色一致性与现有UI行为。
4. 固定源码和证据，等待可用fresh/read-only独立审查，有发现则修复复查，通过后再最终验证。

## Decisions

用户截图展示真实浮层消息标题仅加粗、工具结果为大段原始JSON，与预览有实质差异。上一轮仅迁移顶部，真实消息仍拼成一个Markdown文档，未复用预览的类型化呈现。此次按原设计修复，采用单一GuardMessageList供两个入口使用，不继续维护两套着色逻辑。

工具名称、调用ID及参数只来自实际SDK公开数据。旧daemon缺少工具名时用Tool回退，不猜测关联。新的历史投影保留公开text和toolCall及toolResult字段，剔除私有thinking并对参数中的身份和凭据字段作脱敏，历史投影总量受24KB预算约束。长详情格式化后按字符、原始行和实际折行数量限幅，不改写保存的原始Guard会话。

## Execution Log

### 001 — 复现与根因

对照截图与当前实际入口：GuardChat使用一个Markdown组件累积客户端打印；预览独立根据消息类型选择颜色。daemon历史只保留role和text，助手的纯toolCall内容丢失，toolResult也丢失工具名。当前SDK隔离实例复现真实浮层使用单Markdown，证据保存在before.json；首次原观察脚本还暴露/status输出会被异步历史快照重置的时序，改为系统通知与历史分别存储并按时间合并。

### 002 — 实现

新增共享GuardMessageList，真实浮层及预览均实例化同一实现。用户、助手、工具调用/结果、MCP、错误和系统等类型有明确颜色、标签、状态和详情层次；正文继续使用原生Markdown，工具详情用纯文本并格式化JSON，最多10个源行、12个显示行，过长显示shortened。省略只有工具调用而没有正文的空助手块。

daemon增加公开历史投影，保留真实toolCall、toolResult身份和调用参数，实时工具事件提供同一来源的公开数据。客户端新增可选结构化历史及消息回调，默认CLI打印路径保留。真实浮层按消息流更新并重建历史，不再用单Markdown累计。系统通知独立保留并与历史按公开时间排序，避免/status被刷新清空。原控制、配置及输入路径不变。

### 003 — 当前宿主观察

Pi 1.9.0实际InteractiveMode、隔离Guard进程、Unix IPC和本机模拟模型完成一次真实guard_target_status工具调用与后续回复。观察实时tool running、finished及text经过结构化入口；读取实际daemon inspect并重新打开浮层，仍有真实命名调用块和结果块。RGB前景确认助手与工具颜色不同。实际和预览加载同一渲染实现，同一消息集合渲染字节完全一致。合成MCP错误及大JSON夹具验证类型、错误颜色与展示限幅；未调用真实MCP服务。

历史投影夹具确认保留公开工具身份且排除私有thinking、inputId和token。Signal rail、真实配置刷新、补全、分页固定顶部、窗口尺寸、草稿保护、只读呈现约束、Stop按钮、普通模式和关闭后主输入草稿及上下文保留均通过。JavaScript语法、匹配当前宿主的真实浮层及预览严格TypeScript检查和差异格式检查通过。未运行单元测试或项目测试套件，没有操作生产Guard。

观察脚本首次用JavaScript类对象身份比较跨扩展加载，后改为比较实际渲染实现及输出；输出对比首次遗漏系统通知，后使用实际渲染器消费的完整消息集合，最终通过。上述均为观察脚本修正，未弱化所需的消息内容及字节一致性条件。证据见[observations.json](../artifacts/fix-guard-message-rendering/evidence/observations.json)及[真实消息ANSI输出](../artifacts/fix-guard-message-rendering/evidence/real-message-blocks.ansi)。

## Task Summary

**共享消息呈现**：[pi/lib](../../../pi/lib/) 新增GuardMessageList及历史适配，真实GuardChat消费结构化历史和实时输出；用户/助手、工具、MCP和错误按类型着色，保留Markdown正文并限制长详情。

**预览入口**：[pi/extensions](../../../pi/extensions/) 删除重复消息着色函数，改用同一组件；预览样例类型复用真实消息类型。

**公开消息数据**：[bin/guards](../../../bin/guards/) 新增有长度预算的历史投影，补充工具公开身份及参数，客户端通过可选回调提供结构化消息，保留原CLI路径与控制逻辑。

**复现及观察证据**：[evidence](../artifacts/fix-guard-message-rendering/evidence/) 保存修复前事实、隔离工具链观察脚本、最终结果与ANSI输出。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| Simplicity | A | 删除预览重复着色，真实与预览共用一套组件；复用现有快照、事件和原生Markdown。 | 新旧daemon数据字段需保留回退；系统通知需与历史合并。 |
| Stability | A | 真实进程、IPC、工具调用、重开历史和字节一致性通过；语法与宿主类型检查通过，原控制交互有回归观察。 | 独立审查尚未执行；真实MCP、用户可见终端及完整模型弹窗未运行核对。 |
| Completeness | A | 用户指出的颜色、类型块及长JSON问题已有同源渲染与真实历史/实时观察证据。 | 当前生产进程未重载；旧daemon不能凭空恢复此前未公开的工具名称与参数，需要加载新版。 |

## Block

- Reason: 本次跨daemon公开历史、客户端事件与真实UI的修复需要R2独立只读审查；当前会话无可调用的fresh/read-only Reviewer调度能力，不能以作者自查代替Passed。
- Unblock when: 在可验证的新上下文中调度实际只读Reviewer访问当前固定源码和证据，完成task-review；有发现则修复复查，通过后执行最终验证。

## Result

- T1: 当前Pi 1.9.0、隔离真实Guard和Unix IPC验证实时工具事件、流式正文、daemon公开历史与重开消息；同一消息在实际/预览渲染器中字节一致；RGB标题和长JSON限幅通过。MCP错误使用合成夹具，未连接真实服务。见observations.json和real-message-blocks.ansi；当前生产会话尚未重载。
- Review gate: Required — 需要fresh/read-only独立审查；当前会话无调度能力，保留Required。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 跨daemon公开历史与实时事件、客户端回调、共享渲染器及真实UI；增加公开工具元数据投影并改变历史重建，需要独立审查数据边界与重连行为。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/fix-guard-message-rendering/evidence/c8b81ab87097ad1fc5a45fb153f82a5186f2fdaab96ea22fe84ac8866bae7001.json#c8b81ab87097ad1fc5a45fb153f82a5186f2fdaab96ea22fe84ac8866bae7001
- Evidence: Execution Log 001–003；before.json、observations.json与真实消息ANSI输出；源码语法和当前宿主类型检查。
- Task fingerprint: ee7b33348fd978c9ba121aa77d6c7138a0f3dbcffacf9fc3221af7f3b7c4e5b7
```

## 范围

```
修复真实 Guard 浮层消息块与已确认预览不一致的问题。保留 Signal rail 顶部、现有控制权限、模型选择和输入行为；不修改当前生产 Guard、不自动重启、不提交本轮源码改动。真实消息只展示公开正文与工具元数据，不读取私有 thinking。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "真实 Guard 浮层与guard-preview共用消息块呈现，用户、助手、工具调用与结果、MCP及错误有一致的类型、颜色和详情层次；历史与实时输出均走该路径，限制长工具输出，保留Signal rail顶部和现有控制及输入行为。"
  }
]
```
