---
legacy: true
task_id: panel-number-separator
reason: empty plan
source_sha256: 415e311c4af32b951f342a59418b28c1a3bd1b8426a3a3cc5c0e14f83921bf99
---

# 任务与提案编号改用冒号连接

**归档原因**　已完成但未记录执行计划　·　**原状态**　completed　·　2026-12-19T12:13:24.092Z

[原始记录](../tasks/tasks/panel-number-separator/task.v2.archive.json)

## 范围

```
任务前缀
```

## 目标

```
[
  {
    "id": "prefix",
    "description": "T7:P5 双颜色，无提案不加冒号"
  }
]
```

## 摘要

```
编号间使用冒号。
```

## 结果

```
{
  "prefix": "直接调用前缀得到 T7:P5 和 T7，模拟主题保留 accent 与 warning，diff 检查通过。"
}
```

## 交付物

```
[
  {
    "id": "overlay",
    "targetIds": [
      "prefix"
    ],
    "kind": "file",
    "path": "pi/extensions/csl-task-overlay.ts",
    "change": "modified"
  }
]
```

## 验收

```
{
  "status": "passed",
  "evidence": "直接调用前缀得到 T7:P5 和 T7，模拟主题保留 accent 与 warning，diff 检查通过。",
  "at": "2026-12-19T12:13:23.900Z"
}
```
