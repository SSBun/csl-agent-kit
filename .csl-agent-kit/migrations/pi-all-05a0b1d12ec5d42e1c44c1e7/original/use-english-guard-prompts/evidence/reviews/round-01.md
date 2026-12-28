# Review round 01

- Schema: task-review-report/v1
- Task: use-english-guard-prompts
- Round: 01
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/use-english-guard-prompts/evidence/156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579.json#156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579
- Task fingerprint: 7a9ed91cc491f19e9ab1c25bb97931c478f707e1d27d30409bdcbbf98b0783cb
- Outcome: no blocking findings
- Mode: independent subagent
- Run: 01a25e2f-40d4-715d-a97a-e1e9f4ce4bdb

## Reviewer feedback

实际模式：独立只读审查。未修改文件或任务状态，未运行项目测试、验证脚本或实际进程操作。

审查范围与快照：按 T1–T4 检查了 daemon、runtime、bridge、client 及两处使用说明，并追踪了 Pi 扩展的目标历史入口和聊天浮窗的操作交接。以提供的快照 `156e82d74e2786f0ac032246b1485ab0a708a73f65b24be8d2b57d644aedd579` 为预期版本，累计 diff 中其他功能的早前改动未归入本任务。

**Findings: none.**

在已检查代码中，未发现有证据支持、且后果明确的 T1–T4 遗漏：

- 内置系统提示、工具说明和新回合标记已采用英文；用户配置仍作为原文插入，回复语言指令仍要求中文，历史展示兼容新旧输入标记。
- `noProgressLimit` 缺省为 2，接受正安全整数或 `null`。聊天修改检查当前 claimed 输入 ID，以及原输入查看端是否仍持有写入权；保存结果用于配置事件、查询和后续模型提示。
- 保存上限的路径保留计数和启停状态，不启动、恢复或直接派发。报告路径仍仅对尚未计数的本 Guard settled 干预更新计数，有进展归零，重复报告和手动派发不增加计数。
- 关闭阈值仅跳过无进展上限判断；complete、blocked、自动唤醒前的目标状态检查及未知投递保护仍有独立处理路径。

**Unverified risks**

- **快照身份尚未独立核验。** 当前工具仅支持读取与搜索，不能计算文件哈希，也未取得当前 Git 状态。影响 Target：T1–T4。代码内容审查已进行，但“当前文件与指定快照完全一致”的验证受阻，需父会话核对；本结果不构成对核验后其他版本的审查。
- **生产模型的自然语言判断缺少运行证据。** 影响 Target：T3，以及 T4 中“仅在明确修改请求下保存”的语义边界。确定性模型驱动直接选择工具参数，能够验证工具调用后的权限、保存和运行时行为，不能证明生产模型会正确区分查询、引用、条件请求和明确修改。该部分验证未完成；运行时静态检查不受此限制。

**Checks performed**

只读比对任务要求、决策、累计 diff 和实际代码；沿聊天提交、工具开放、输入授权、配置保存、桥接查询、报告计数及停止条件追踪入口和消费者。未执行任何运行验证。

**Author evidence examined**

已读取快照中的 `pi-observations.json`，以及原始 `observe.mjs`、`reuse.mjs`、`dispatch.mjs`。其中默认两次、自定义三次、关闭后继续、去重、进展清零和查看端权限等断言与实现路径对应。上述运行结果均为作者提供的观察，本轮未复跑。

**Coverage limits**

本轮仅覆盖所委托功能及相关调用边界。未审计无关累计改动，未验证生产模型、真实业务 Guard 或部署中的进程是否已加载新版。无既有 TR-ID 需要复核，本轮未新增阻塞项。
