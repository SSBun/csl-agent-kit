---
legacy: true
task_id: add-glm5-2-model-preset
reason: historical
source_sha256: edaa07404094b76369a82ee215a7dfc9576e44cd1ecbc0f434bd10155200c58f
---

# 添加 glm5.2 模型预设

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-08-20 14:40)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/add-glm5-2-model-preset/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/add-glm5-2-model-preset/original.md)

```
# 添加 glm5.2 模型预设

Status: Completed (2026-08-20 14:40)
Kind: Task

## Target
- [x] 在 `~/.pi/agent/presets.json` 添加预设 `glm5.2` → `{provider: "glm", model: "glm-5.2", thinkingLevel: "off"}`，保存后 `/preset glm5.2` 可切换成功。

## Plan

1. 在 presets.json 中追加 glm5.2 预设。
2. 验证 JSON 有效，并确认扩展加载逻辑接受该条目（glm-5.2 非推理模型，off 合法）。

## Result

- 已追加 `glm5.2` 预设并通过扩展真实加载路径验证：`/preset glm5.2` 通知 `Preset "glm5.2": glm/glm-5.2 · off`。
```
