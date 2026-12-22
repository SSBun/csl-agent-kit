# Review round 01

- Schema: task-review-report/v1
- Task: configure-guard-in-chat
- Round: 01
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/configure-guard-in-chat/evidence/e508f1b74119bf14a5e01ca6be586f178915a34f857818a19d34ff7de3d98f9c.json#e508f1b74119bf14a5e01ca6be586f178915a34f857818a19d34ff7de3d98f9c
- Task fingerprint: 1bd801cd8c0ef9dca9c3284e046c0a6d0f90891a341e00331ccaee06ce6fc59a
- Outcome: findings
- Mode: independent subagent
- Run: 01a254bc-68d0-75c1-9d66-871b2bf3cb75

## Reviewer feedback

实际模式：independent subagent，单轮只读审查。未修改文件、运行 CLI、执行测试或调用真实业务 Guard。

审查范围与快照：核对了任务 T1–T3、Scope、指定的七份实现与文档，以及相关调度、持久化和生命周期代码；以工作区当前文件为准，未用 HEAD 或 git diff 替代。收到的快照标识为 `e508f1b74119bf14a5e01ca6be586f178915a34f857818a19d34ff7de3d98f9c`；内容一致性仍须由父进程前后 `check-evidence` 结果确认。

**Findings**

**TR-1 — Concern**

- **Severity：** Medium
- **Location：** [daemon.js:231](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/guards/daemon.js:231)、[daemon.js:258](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/guards/daemon.js:258)、[tool-contract.md:92](/Users/caishilin/Desktop/personal/csl-agent-kit/skills/meta/agent-guard/references/tool-contract.md:92)
- **Issue：** 启动监督后，同一 Guard 会话无法再通过自然语言保存目标和完成条件的修订，遗漏 T2“这些配置可继续编辑”的对话能力。
- **Evidence：** 实际入口是用户在已启动的 Guard 浮窗中发送普通文字，client 将其交给 daemon 的 `chat`。`activate()` 删除并持久化 `setupRequired`；随后 `drain()` 对直接用户轮次仅开放监督工具及 `guard_update_responsibilities`，没有目标和完成条件的更新工具。`guard_configure_supervision` 本身也要求 `setupRequired`，因此暂停、重开浮窗或重启原实例都不能恢复这项对话编辑能力。契约第 92 行明确把其他字段修改转回主 Agent 的 `configure` 入口。作者的新入口观察脚本只在启动前修改目标、职责、条件和间隔，启动后即停止实例，未覆盖此场景。
- **Impact：** 用户完成首次配置并启动后，再在原会话中要求修改监督目标或完成条件，无法通过这条对话路径持久保存；后续监督继续使用旧值。现有 `/configure JSON` 和主会话入口提供了替代操作，但未满足约定的同一 Guard 对话编辑流程。
- **Suggested next step：** 在已配置 Guard 的当前直接用户轮次支持目标和完成条件修订，保留输入身份校验、未请求字段和暂停状态，不因修改而自动恢复或立即干预；补充启动后修改、读回及后续轮次使用新值的隔离观察。

**Unverified risks**

- **快照一致性：** 本轮仅获准使用 read/find/grep/ls，未独立计算文件哈希，也未收到父进程前后比对结果。影响 T1–T3 的审查版本归属；当前阻塞最终快照确认，需主会话补齐 `check-evidence` 结果。
- **真实模型的自然语言配置表现：** 三份观察使用本机确定性模型替身，能证明指定工具调用及状态流，不能证明实际模型能可靠地从自然语言提取、保留和修订配置。影响 T2 的实际交互效果；真实模型验证未在本轮授权范围内。

**Checks performed**

- 静态追踪名称输入 → 待配置创建 → 浮窗连接 → 直接用户配置 → 显式启动 → timer/hook → 主会话投递保护。
- 检查待配置标记、配置和计划的保存位置，以及停止后恢复原会话的路径。
- 检查只读查看者、缺配置启动、目标等待、完整 JSON 创建和旧职责编辑入口。
- 未执行任何动态检查；上述结论来自源码阅读。

**Author evidence examined**

- `setup-observation.json` 及 `/tmp/csl-guard-setup.uzCprf/smoke.mjs`：覆盖名称创建、启动前配置、陈旧 inputId、只读和缺配置拒绝、停止后恢复、显式启动及 JSON 兼容。
- `existing-viewer-observation.json`：继承的旧浮窗、生命周期和 CLI 观察摘要。
- `existing-responsibility-observation.json`：继承的职责更新、持久化及后续轮次观察摘要。
- 快照清单及任务自检记录。后两份观察的生成脚本未随本轮材料提供，其布尔结果未作为独立复验结果。

**Coverage limits**

本轮聚焦交互创建及兼容边界，未扩展为仓库审计。未获得可可靠比较的变更前基线，因此没有将现有替代入口或其他既有行为认定为新增回归。TR-1 是当前交付相对 T2 的能力缺口；本轮没有先前 TR-ID 需要复核。
