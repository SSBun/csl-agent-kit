---
legacy: true
task_id: clarify-topic-tasks-resources-spec
reason: historical
source_sha256: 373590fa37fcba0d4d0e65d913140d3ece74c90fb216c4e86efc34269dfe344d
---

# 完整改造 Topic 任务与共享资料机制

**归档原因**　历史导入记录　·　**原状态**　In Progress (2026-10-14 16:14)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/clarify-topic-tasks-resources-spec/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/clarify-topic-tasks-resources-spec/original.md)

```
# 完整改造 Topic 任务与共享资料机制

| Field | Value |
| --- | --- |
| Status | In Progress (2026-10-14 16:14) |
| Kind | Task |

## Target

- [ ] T1: Tasks 采用可点击表格，区分正式关联与历史参考；正式关联保持双向绑定，历史参考不改变旧任务状态、证据或绑定，不要求重开，也不参与成员生命周期检查。
- [ ] T2: Resources 只收录长期复用资料，区分有效约定与参考材料；任务文件不得登记为资源，报告可引用原位置，不自动复制。
- [ ] T3: Resources 列表支持文件及文件夹，每个条目提供可点击链接以打开对应文件或目录，并正确处理空格与中文路径。
- [ ] T4: 同步规范、存储、解析器、写入逻辑、CLI、工作流文档与回归用例，明确旧格式兼容和转换方式；不自动扫描或批量迁移其他工作区，实际Topic数据整理需确认位置与变更范围。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Tasks 采用可点击表格，区分正式关联与历史参考；正式关联保持双向绑定，历史参考不改变旧任务状态、证据或绑定，不要求重开，也不参与成员生命周期检查。"
  },
  {
    "id": "t2",
    "description": "Resources 只收录长期复用资料，区分有效约定与参考材料；任务文件不得登记为资源，报告可引用原位置，不自动复制。"
  },
  {
    "id": "t3",
    "description": "Resources 列表支持文件及文件夹，每个条目提供可点击链接以打开对应文件或目录，并正确处理空格与中文路径。"
  },
  {
    "id": "t4",
    "description": "同步规范、存储、解析器、写入逻辑、CLI、工作流文档与回归用例，明确旧格式兼容和转换方式；不自动扫描或批量迁移其他工作区，实际Topic数据整理需确认位置与变更范围。"
  }
]
```
