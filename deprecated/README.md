# 已停用技能

本目录统一保留已停用的技能包。它们不属于活动 `skills/` 目录，不在 Claude 的技能清单中，也不随 npm 包分发。每个包的 `metadata.internal: true` 用于从通用技能安装器的普通清单中排除；该标记不是宿主通用的禁用开关，停用仍依赖发现目录和分发清单。

| 技能 | 状态 |
| --- | --- |
| [deliberate](deliberate/SKILL.md) | 已停用；保留讨论循环及相关资源。 |
| [adversarial-review](adversarial-review/SKILL.md) | 已停用；保留 Reviewer–Editor 流程及相关资源。 |
| [analyze-project](analyze-project/SKILL.md) | 已停用；保留原项目分析技能。 |
| [release](release/SKILL.md) | 已停用；保留原发布路由技能。 |
| [zhihu](zhihu/SKILL.md) | 已停用；保留原知乎开放平台技能。 |

不得从本目录启动技能。恢复需要用户明确要求，并重新检查发现入口、分发清单、引用及质量门。历史任务、报告和兼容状态中保留的技能名称不表示技能当前可用。

普通审查继续使用 [task-review](../skills/meta/task-review/SKILL.md)。已有会话可能仍缓存旧技能列表；源码更新不代表当前会话已刷新。
