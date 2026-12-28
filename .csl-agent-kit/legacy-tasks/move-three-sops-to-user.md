---
legacy: true
task_id: move-three-sops-to-user
reason: historical
source_sha256: 396c753036b779102628deefd928a67cc87f9702003cfdb663511e703f8472f9
---

# 将三份内置 SOP 迁到用户全局

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 22:16)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/move-three-sops-to-user/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/move-three-sops-to-user/original.md)

```
# 将三份内置 SOP 迁到用户全局

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 22:16) |
| Kind | Task |

## Target
- [x] T1: code-style、concept-metro 和 create-app-icon 及其所需资料可从用户全局 SOP 正常发现和使用，且这三份 SOP 不再随 CSL Agent Kit 内置分发。
- [ ] T2: 将变更后的用户全局 SOP 及其参考资料同步至现有配置的备份存储，并核对同步结果。

## Plan

核对同名项后保留原文迁移三份 SOP 和 Swift 参考。更新受影响的用户 SOP 引用、发布清单、README 和优先级检查样例。检查用户和内置发现结果，通过现有 Restore CLI 配置预览、同步和核对目标文件。

## Execution Log

### 001 — 确定迁移内容和依赖

三份 SOP 在用户范围没有同名项。Swift 参考由 `code-style` 和用户级 `ios-code-style` 共用，后者当前通过仓库旧目录别名引用该文件。公开 README 存在图标 SOP 链接，Claude 清单有已不存在的对应 Skill 条目。现有 Restore CLI 可通过本机已构建的入口运行，备份预览识别已有 iCloud 镜像。

### 002 — 迁移文件并检查发现结果

迁移三份 SOP 和 Swift 参考，四份文件均与迁移前逐字节一致。修正 `ios-code-style` 的相对引用，清理十份 README 和发布清单里的旧入口。优先级检查样例改用仍内置的 `asd-ste100-writing`。实际发现器确认三个目标均来自用户范围。包质量检查通过。备份预览识别五个目标文件，显示已有备份范围内的其他配置更新，预览中没有删除项。

### 003 — 核对发布范围和备份阻塞

npm 打包预览确认只包含 `asd-ste100-writing` 内置 SOP，未包含已移走的 Swift 参考。发布清单 JSON、现有验证脚本语法和 `git diff --check` 均通过。未运行测试套件。

Restore CLI 首次备份和三次重试均返回 `SOURCE_CHANGED`，指向用户配置来源。连续约十秒采样显示多个 Guard 的目标、状态文件持续变化。再次执行 `status` 并逐文件核对镜像，三份 SOP 和 Swift 参考尚缺，`ios-code-style.md` 仍是旧内容。现有 CLI 没有按单个文件备份的参数。

## Task Summary

**用户 SOP** [全局目录](../../../../../../.csl-agent-kit/sops/) 接收三份原文及 Swift 参考，`ios-code-style` 改用同目录下的参考。

**内置分发** [Agent SOP 目录](../../../skills/meta/agent-sops/) 移除迁走的四个文件，同步清理插件清单、十份 README 与相关优先级检查样例。

## Block

- Reason: 当前配置备份整个用户配置目录。运行中的 Guard 持续写入目录，Restore CLI 在提交镜像前拒绝变化中的来源，返回 `SOURCE_CHANGED`。
- Unblock when: 备份来源能在一次完整的 Restore CLI 扫描、复制和复核期间保持稳定，或用户明确授权调整备份范围。成功备份后核对状态和五个目标文件。

## Result

- T1: 发现器确认三项均来自用户级目录；SOP 原文及 Swift 参考与 Git HEAD 逐字节一致，两个引用均可解析；npm 打包预览仅包含 asd-ste100-writing 内置 SOP。skill-quality 和 git diff --check 通过，未运行测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "code-style、concept-metro 和 create-app-icon 及其所需资料可从用户全局 SOP 正常发现和使用，且这三份 SOP 不再随 CSL Agent Kit 内置分发。"
  },
  {
    "id": "t2",
    "description": "将变更后的用户全局 SOP 及其参考资料同步至现有配置的备份存储，并核对同步结果。"
  }
]
```
