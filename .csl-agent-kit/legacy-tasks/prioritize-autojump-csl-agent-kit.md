---
legacy: true
task_id: prioritize-autojump-csl-agent-kit
reason: historical
source_sha256: dd02112aeaa2a72397bc39bd97f122d68b3d664de9dec5d9e63c0e66dfb2f8e7
---

# 提高当前项目的 Autojump 优先级

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-11-23 15:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/prioritize-autojump-csl-agent-kit/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/prioritize-autojump-csl-agent-kit/original.md)

```
# 提高当前项目的 Autojump 优先级

| Field | Value |
| --- | --- |
| Status | Completed (2026-11-23 15:25) |
| Kind | Task |

## Target
- [x] T1: j csl-agent-kit 首选当前项目目录

## Execution Log

- 从新开的交互式 zsh 验证了实际跳转。使用 Autojump 的 `-i` 提高项目目录权重。第一次增权后仍命中同名数据目录，第二次增权后命中项目根目录。

## Task Summary

- 提高了当前项目目录在本机 Autojump 记录中的权重。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | A | 使用 Autojump 原生命令调整现有记录。 | 无。 |
| 稳定性 | A | 新开的交互式 zsh 实际跳转至项目目录。 | 后续访问会改变权重。 |
| 完整性 | A | `j csl-agent-kit` 从其他目录跳到项目根目录。 | 验证限于本机 zsh。 |

## Result

- T1: 新开的交互式 zsh 实际运行 j csl-agent-kit，跳到当前项目根目录。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 本机 Autojump 单条记录的低风险权重调整。
- Snapshot: autojump-db-sha256:54d182302c55f9a0c2e65145e44b4fca210d4602ad21798f9c462471ec5e7c55
- Evidence: 项目权重 48.0，同名数据目录 28.3。
- Result clarity: 命令首选路径可直接核对。
- Bounded impact: 仅使用原生增权命令调整当前项目条目。
- Low risk: 权重可用 Autojump 原生命令调整。
- Sufficient verification: 新开的交互式 zsh 实际跳转并核对路径。
- Task fingerprint: 58561f9bf65f52f762a614e6082a60abb09b6812489e01f240c17f313fd0b588

## Verification

- Passed: 再次从新开的交互式 zsh 核对 Autojump 查询返回项目根目录。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "j csl-agent-kit 首选当前项目目录"
  }
]
```
