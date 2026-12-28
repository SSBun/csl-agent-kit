---
legacy: true
task_id: diagnose-guard-preview-parity
reason: historical
source_sha256: 73f565a6e87672cb5e26eda73d87eeb647cfbced0f15215c84560b6136dbb6dc
---

# 查明新开 Guard 浮窗与预览的差异

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-11 14:52)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/diagnose-guard-preview-parity/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/diagnose-guard-preview-parity/original.md)

```
# 查明新开 Guard 浮窗与预览的差异

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-11 14:52) |
| Kind | Task |

## Target
- [x] T1: 根据截图、当前运行记录和两个渲染入口说明真实 Guard 与预览的布局、内容及连接状态差异，标注已证实的原因。

## Execution Log

### 001 — 界面与当前实例核对

预览使用 `GuardPreview` 独立布局及样例，模拟四个状态、三个标签页，默认折叠过程消息并指定绿蓝标题色。真实 `GuardChat` 有独立布局、实际配置和实时历史，使用同一个渲染器的默认配色。两者宽度与高度配置也不同。此前折叠与标题色活动的已验收范围是预览。

从截图匹配到真实 Guard `19223855ff24b17bcbbb`，只读 IPC inspect 得到新鲜心跳、`configuring`、无错误、输入回执与历史均为空、没有下次检查。配置文件符合截图中的名称、模型和间隔。界面显示连接断开及随后的配置快照，已确认当前连接可达；未捕捉首次断开的确切原因。新会话的真实设置提示和按钮有中文硬编码，属于独立布局文案。

## Task Summary

本次交付源码与运行状态诊断，产品文件与 Guard 状态只读。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 直接核对两个渲染入口与当前 Guard 公开快照。 | 诊断范围为截图中的浮窗。 |
| 稳定性 | S | 独立布局、共享渲染器、折叠及配色均有明确调用点，IPC 已读回。 | 未观察首次连接断开的当时状态。 |
| 完整性 | S | 界面、数据、英文文案差异与当前 Guard 启动状态均已定位。 | 未启动、配置或重载运行中的 Guard。 |

## Result

- T1: 已查预览与真实浮窗的独立布局、不同样例与运行数据、配色与默认折叠，且核验截图匹配实例目前能响应、无配置和历史。此前断线具体原因未知。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R0
- State: Current
- Reason: 诊断代码与运行公开状态，产品只读。
- Snapshot: sha256:78d54f502186d76dfe6186eb46036774f33dd76caf5f3adfa656d970aff5a839/55670c1f185970cf4065d22480c6da1c6bafb8b8bb0a4e0113cf8239b000d24a/d869d54919604bcaeda88a162acacc95caf362aeadd6681038ea79e2b8347d92
- Evidence: 预览与真实构造、渲染及挂载入口，开始配置快照，IPC inspect 公开结果。
- Task fingerprint: b6c01ed096ba3af0af72bfbcd49e2f042ddde3e3ea9fba41b8b803ce010036a3

## Verification

- Passed: 两处源码直接追踪及真实 Guard 只读 IPC 核对；没有运行项目测试。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "根据截图、当前运行记录和两个渲染入口说明真实 Guard 与预览的布局、内容及连接状态差异，标注已证实的原因。"
  }
]
```
