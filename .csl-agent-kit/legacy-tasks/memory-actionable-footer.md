---
legacy: true
task_id: memory-actionable-footer
reason: empty plan
source_sha256: 1beb87999fa8c36cb72cc150f053c2e4108ec03319fe9dd0f71e8642e12cb6c9
---

# 仅提示可手动处理的记忆失败项

**归档原因**　已完成但未记录执行计划　·　**原状态**　completed　·　2026-12-21T02:51:12.891Z

[原始记录](../tasks/tasks/memory-actionable-footer/task.v2.archive.json)

## 范围

```
Pi 记忆状态栏
```

## 目标

```
[
  {
    "id": "t1",
    "description": "失败数只包含可手动处理项，零时隐藏警示"
  }
]
```

## 摘要

```
状态栏只统计面板能重试保存的记忆，保留后台失败历史。只读核验，未运行测试。
```

## 结果

```
{
  "t1": "当前工作区只读查询显示 4 条历史失败、0 条 approved，使用修改后的查询与 memoryLabel 输出 Mem。面板对 approved 提供 A Retry save，保存成功转 applied。语法及差异检查通过，未运行测试或重载界面。"
}
```

## 交付物

```
[
  {
    "id": "bridge",
    "targetIds": [
      "t1"
    ],
    "kind": "file",
    "path": "bin/memory/formation/bridge.js",
    "change": "modified"
  }
]
```

## 验收

```
{
  "status": "passed",
  "evidence": "再次通过 node --check 与 git diff --check。当前数据渲染 Mem，已确认计数条件与面板重试保存一致。",
  "at": "2026-12-21T02:51:12.711Z"
}
```
