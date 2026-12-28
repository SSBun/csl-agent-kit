---
legacy: true
task_id: pi-ctrl-super-p
reason: empty plan
source_sha256: c1a4cbb61a2b4223b2da988e23190b1f2c094ebe1f5d3b5cd919d59ae9a7b49e
---

# 设置 Pi 消息跳转快捷键

**归档原因**　已完成但未记录执行计划　·　**原状态**　completed　·　2026-12-17T03:48:15.360Z

[原始记录](../tasks/tasks/pi-ctrl-super-p/task.v2.archive.json)

## 范围

```
用户级 Pi 快捷键
```

## 目标

```
[
  {
    "id": "t1",
    "description": "Pi 识别 ctrl+super+p 并跳到上条消息"
  }
]
```

## 摘要

```
已添加 Ctrl+Command+P，保留原快捷键。当前会话需 /reload。
```

## 结果

```
{
  "t1": "Pi 1.10.0 重载用户配置后匹配 CSI 112;13u，冲突为空，未实测终端。"
}
```

## 验收

```
{
  "status": "passed",
  "evidence": "Pi KeybindingsManager.reload 读取两键且 matches 返回 true，未模拟物理按键。",
  "at": "2026-12-17T03:48:15.224Z"
}
```
