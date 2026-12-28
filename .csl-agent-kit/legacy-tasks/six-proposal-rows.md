---
legacy: true
task_id: six-proposal-rows
reason: empty plan
source_sha256: 5c196284fa8f031a135a13df9a5e1cf0ddcd81d2f0b5938bfd31bd4c4f236f5a
---

# 项目提案显示上限调整为六条

**归档原因**　已完成但未记录执行计划　·　**原状态**　completed　·　2026-12-16T10:55:34.092Z

[原始记录](../tasks/tasks/six-proposal-rows/task.v2.archive.json)

## 范围

```
Pi Project Proposals
```

## 目标

```
[
  {
    "id": "t1",
    "description": "提案列表最多显示六条"
  }
]
```

## 摘要

```
项目提案上限六条，任务上限保持三条。
```

## 结果

```
{
  "t1": "70 和 160 列均显示 6 项，第六项点击返回 evals-system。模拟第七项时标题计数 7，正文仍为六条。"
}
```

## 验收

```
{
  "status": "passed",
  "evidence": "tsc 通过，核对项目列表输入及六条上限。",
  "at": "2026-12-16T10:55:33.976Z"
}
```
