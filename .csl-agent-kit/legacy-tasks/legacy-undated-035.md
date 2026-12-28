---
legacy: true
task_id: legacy-undated-035
reason: historical
source_sha256: 37a2fd341f9746d2d6e08f63b4c56f39b12ff675ddb43c745915035ca60aae93
---

# 压缩 Tips 候选上下文

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/legacy-undated-035/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/legacy-undated-035/original.md)

```
# 压缩 Tips 候选上下文

## 计划

- [x] 先补回归断言，要求候选 hook 与 Pi 上下文保留服从语义但删除冗余说明。
- [x] 将候选 tips 头部压缩为最少的确认、适用与优先级信息。
- [x] 运行聚焦与全量检查、规则审计及打包检查，再继续 v3.0.0 发布。

## 复核

- 候选 hook 现在只输出一行“当前 prompt 已命中的已确认指令，除非高优先级指令冲突则遵守”说明与 tip 条目；不再输出来源路径、编号检查清单或重复的确认语句。Pi 使用相同的精简优先级语义。
- 测试先行确认 RED：旧输出缺少新短头部且仍含冗余前言；实现后 tips 的 18 项测试、Pi 的 9 项测试与全量 37 项检查均通过。
- `skill-quality` lint、资源边界与 trigger eval（20/20）通过；governance 仅报告既有的可选 `manifest.json` 缺失。
- 已存在会话中的旧长上下文无法回写删除；当前本机插件直接链接工作区，后续匹配 prompt 会使用新格式。
```

## 计划

```
[
  {
    "id": "s1",
    "description": "先补回归断言，要求候选 hook 与 Pi 上下文保留服从语义但删除冗余说明。"
  },
  {
    "id": "s2",
    "description": "将候选 tips 头部压缩为最少的确认、适用与优先级信息。"
  },
  {
    "id": "s3",
    "description": "运行聚焦与全量检查、规则审计及打包检查，再继续 v3.0.0 发布。"
  }
]
```
