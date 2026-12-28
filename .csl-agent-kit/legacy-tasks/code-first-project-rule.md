---
legacy: true
task_id: code-first-project-rule
reason: empty plan
source_sha256: fbed96761874301f3886a9955dda38cd73b3e1451c8b4e8464ece04bdc481e7a
---

# 保存确定性代码优先的项目规则

**归档原因**　已完成但未记录执行计划　·　**原状态**　completed　·　2026-12-23T04:24:05.172Z

[原始记录](../tasks/tasks/code-first-project-rule/task.v2.archive.json)

## 范围

```
仅限当前项目规则
```

## 目标

```
[
  {
    "id": "t1",
    "description": "优先用确定性代码处理操作，仅在必要时调用模型，验证项目规则加载"
  }
]
```

## 摘要

```
已保存确定性代码优先规则，限制模型调用。仅改项目提示，未运行单元测试。
```

## 结果

```
{
  "t1": "Pi hook active，加载结果与内置、用户、项目规则顺序拼接完全一致，新增规则仅在项目末尾。"
}
```

## 交付物

```
[
  {
    "id": "rule",
    "kind": "file",
    "targetIds": [
      "t1"
    ],
    "path": ".csl-agent-kit/agent-rules.md",
    "change": "modified"
  }
]
```

## 验收

```
{
  "status": "passed",
  "evidence": "复核规则合并内容一致，git diff --check 通过，启动钩子 active。",
  "at": "2026-12-23T04:24:04.851Z"
}
```
