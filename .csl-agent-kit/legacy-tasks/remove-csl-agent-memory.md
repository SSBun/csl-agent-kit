---
legacy: true
task_id: remove-csl-agent-memory
reason: historical
source_sha256: 06a90929abb86d064d2a225becc5dfdaf4f87901167905d2b5d190d7530be4e5
---

# 完整移除 CSL Agent Kit 旧记忆系统

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 15:09)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/remove-csl-agent-memory/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/remove-csl-agent-memory/original.md)

```
# 完整移除 CSL Agent Kit 旧记忆系统

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 15:09) |
| Artifacts | [Artifacts](../artifacts/remove-csl-agent-memory/) |
| Kind | Task |

## Target
- [x] T1: 当前 CSL Agent Kit 移除 agent-memory 技能、Dashboard、后台服务、记忆 CLI 与各宿主的自动注入及维护入口，安装和文档不再提供旧功能。
- [x] T2: 本机现有 CSL Memory 后台服务停止，更新后的宿主不会重新启动该服务；Task、Topic、Rules、SOP 和其他 Hook 仍可使用。
- [x] T3: 已有用户级与项目级记忆文件保留在磁盘，更新后的系统不再读取或写入这些数据。

## Scope

用户确认完整移除旧功能，另明确要求移除 Pi 记忆插件。删除 Pi Memory bridge 和专属 Hook。保留 Pi 通用上下文扩展、现有记忆数据、其他工作区功能和历史任务记录。交付为本地改动。

## Plan

1. 拆除 CLI、宿主和分发入口，移除专用实现及过时文档和检查。
2. 在共享服务无活动写入时停止旧服务。核对现有数据和宿主加载边界。
3. 校验分发、技能、在位功能和变更范围，完成独立复核。

## Execution Log

### 001 — 范围确认

Pi 用户级来源指向本工作区，记忆桥通过通用 `csl-context-hooks` 扩展加载，删除桥接模块和它的注册即可保留通用 Hook。旧服务仍在运行，有本工作区的维护批次。使用其受控停止入口，留存旧记忆文件。当前工作区有未提交的旧 Memory 源码改动，移除前保留源代码差异用于找回。

### 002 — 旧服务和本机接入

观察到旧 daemon PID 28635。批次完成后通过原有 `ifIdle:true` 停止接口退出，回查进程、运行描述与锁均已消失。Pi 源码接入删除后，本机缓存的 Codex 2.0.0 插件曾仍包含两条旧 Hook 和技能。使用旧客户端的 Hook 管理命令关闭这两个 ID，并对该缓存中的唯一技能文件设置 Codex 的路径级禁用。保留安装缓存与原有插件配置。现有已打开的 Pi/Codex 会话需重新加载，当前任务未关闭任何会话。

### 003 — 自检

按实际工作树基线生成 [改动范围](../artifacts/remove-csl-agent-memory/evidence/change.patch) 和 [删除清单](../artifacts/remove-csl-agent-memory/evidence/removals.txt)，记录 33 个专用文件删除及 28 个活动文件修改。实际 CLI 帮助和三种宿主安装预览正常，npm 打包预览 196 个文件且无旧 Memory 路径。Pi SDK 在隔离根实际加载通用扩展及 47 个技能，并调用会话入口验证 Rules、SOP 与 Task 契约仍注入。无 Memory 事件处理器、技能或数据目录生成。18 个用户级和本项目知识文件相对服务停止后的基线摘要一致。两份剩余修改技能通过质量门禁，均有既有上下文体积警告。未运行项目测试套件，也未验证第三方宿主旧版本的会话热刷新。旧源码的未提交差异保存在 `/tmp/csl-remove-memory.15jBZN/old-memory-source.patch`。

## Task Summary

**产品运行时**移除 [CLI](../../../bin/) 的旧记忆命令及服务、Dashboard 和专用依赖。**Pi**移除[记忆接入](../../../pi/)，保留通用上下文扩展。**技能及分发**清理[活动技能和 Hook](../../../skills/)，保留目录迁移和非 Memory Hook。**项目文档**同步[首页](../../../README.md)和九份译文。**本机**已关闭旧服务及旧 Codex 缓存的两条自动 Hook，配置了精确技能禁用，保留记忆数据。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 删除专用实现和引用，共享扩展只去除记忆注册。 | 旧 Codex 缓存需精确的兼容禁用配置。 |
| 稳定性 | A | Pi SDK 隔离调用、CLI 安装预览与分发检查通过，确认原数据摘要。 | 未运行测试套件；已运行会话须重新加载。 |
| 完整性 | S | Dashboard、后台、CLI、技能和 Pi 入口全部退出分发，旧 daemon 已退出。 | 本地交付，旧 Codex 技能文件仍物理存在但有专门的禁用配置。 |

## Result

- T1: 61 个产品范围文件的基线差异已复查。CLI 帮助、三种宿主安装预览、196 文件分发清单、宿主 Hook 清单和十份 README 不再暴露旧组件。旧 Codex 安装缓存设置了两个 Hook 及单个技能禁用。
- T2: 旧 daemon PID 28635 在空闲边界退出并清理描述与锁。Pi SDK 在隔离根加载通用扩展及 47 个技能，实际调用会话入口确认依然注入 Rules、Task 与 SOP；无记忆注册。已运行会话需加载更新。
- T3: 对照旧服务停止后的基线，用户级和本项目的 18 个知识文件均存在且摘要一致。Pi 隔离验证没有创建用户级或项目级记忆根。旧数据未纳入发布或迁移。
- Review gate: Passed — 第 01 轮独立静态复核无产品缺陷或阻断发现。运行与数据回查由负责人重做，快照和报告已核验。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 同一变更拆除跨宿主运行入口、后台服务、分发以及迁移消费者，需要复核残留运行路径与保留行为。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/remove-csl-agent-memory/evidence/8947e6d6fbf9efd6b6e711e8201b7236f61624e4283d2bce99b75a5ddd0a80b5.json#8947e6d6fbf9efd6b6e711e8201b7236f61624e4283d2bce99b75a5ddd0a80b5
- Evidence: Task 的 Result、日志 002 至 003 与托管快照中的范围差异。
- Task fingerprint: 8469990eca6b1cacc7f80e386722d4ddaf6701ed85e0015928383b4e12969080

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/remove-csl-agent-memory/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/remove-csl-agent-memory/evidence/8947e6d6fbf9efd6b6e711e8201b7236f61624e4283d2bce99b75a5ddd0a80b5.json#8947e6d6fbf9efd6b6e711e8201b7236f61624e4283d2bce99b75a5ddd0a80b5 | no blocking findings | d94e8e4c7288696b689df2fbf989fc292c7749a391af8a14b342ac7dcf2a64d3 |

## Verification

- Passed: 核对范围快照、报告和差异格式。复查旧 PID、运行描述和锁均不存在，18 个知识文件摘要匹配，Codex 精确禁用配置在位。Pi SDK 隔离加载保留 Task、Rules 和 SOP，分发及 CLI 预览排除旧 Memory。未运行项目测试。
```

## 范围

```
用户确认完整移除旧功能，另明确要求移除 Pi 记忆插件。删除 Pi Memory bridge 和专属 Hook。保留 Pi 通用上下文扩展、现有记忆数据、其他工作区功能和历史任务记录。交付为本地改动。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "当前 CSL Agent Kit 移除 agent-memory 技能、Dashboard、后台服务、记忆 CLI 与各宿主的自动注入及维护入口，安装和文档不再提供旧功能。"
  },
  {
    "id": "t2",
    "description": "本机现有 CSL Memory 后台服务停止，更新后的宿主不会重新启动该服务；Task、Topic、Rules、SOP 和其他 Hook 仍可使用。"
  },
  {
    "id": "t3",
    "description": "已有用户级与项目级记忆文件保留在磁盘，更新后的系统不再读取或写入这些数据。"
  }
]
```
