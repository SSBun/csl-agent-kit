# Review round 01

- Schema: task-review-report/v1
- Task: implement-pi-session-guard
- Round: 01
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/implement-pi-session-guard/evidence/67295ee188253ce0450aa12d617de2ee2c62b6b85d5e35ee8da3ec31158701c5.json#67295ee188253ce0450aa12d617de2ee2c62b6b85d5e35ee8da3ec31158701c5
- Task fingerprint: 218592bf0e95ead869bb11aeebb909aed30777f790a366da7a2dfdaf9dd84556
- Outcome: invalidated by drift
- Mode: independent subagent
- Run: f0d765d2-f411-4bcf-8ce9-1a721179e21e

## Reviewer feedback

## Review

**Review mode**：independent subagent，单轮只读审查。

**Reviewed scope / snapshot**：审查 `implement-pi-session-guard` 的 T1–T7，覆盖六个 Guard 运行模块、三个 Pi 扩展、统一面板、任务面板适配及相关说明。快照为 `67295ee188253ce0450aa12d617de2ee2c62b6b85d5e35ee8da3ec31158701c5`，清单共 26 个文件。README 仅审查第 151 行的新增 Guard 段落。

**Correct**：实际代码将 AgentSession、timer 和串行执行队列归属各 Guard daemon；查看客户端通过 IPC 连接。目标投递桥先持久化 claimed，再发送提示，并保留 unknown。统一面板明确按 tasks、guards 顺序组合。

**Findings**：

- **TR-1 · P1 · Critical Finding：失败的计划修改会污染现有计划，导致 daemon 退出并影响恢复。**
  - **位置**：[daemon.js](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/guards/daemon.js:227)，另见第 73、130、134 行；关联 T1、T2、T7。
  - **问题与证据**：两个修改计划入口都先执行 `this.state.schedule = schedules.normalize(params)`，然后才调用 `schedules.next()`。例如 `{"cron":"0 0 31 2 *","timeZone":"UTC"}` 能通过语法归一化，但没有有效日期，`next()` 会抛出 `INVALID_CRON`。请求虽然报错，内存计划已经被替换。原 timer 到期后再次调用 `arm()`，会在未捕获异常的 timer 回调中退出。期间 heartbeat 还会把无效计划保存到 state；恢复时构造函数优先读取该计划，启动后的 `arm()` 再次失败。
  - **影响**：一次被拒绝的配置修改可以破坏原本正常的监督，且普通 resume 无法修复已保存的无效计划。
  - **建议**：先在局部变量中完成归一化和下一触发时间校验，全部成功后再替换状态、调整 timer 并保存。两个入口均需修正。

- **TR-2 · P2 · Concern：恢复已有会话后，首次打开客户端可能不显示已有公开历史。**
  - **位置**：[daemon.js](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/guards/daemon.js:207)、[client.js](/Users/caishilin/Desktop/personal/csl-agent-kit/bin/guards/client.js:44)；关联 T5、T7。
  - **问题与证据**：daemon 恢复持久化的 `seq` 和会话，但 `publicEvents` 初始化为空。新客户端携带 `after=0` 连接时，当前 gap 条件返回 false，返回的 events 也为空。虽然 snapshot 包含历史，客户端仅在 `response.gap` 为 true 时打印它；普通 `show()` 只显示身份、状态和最近行动。随后客户端直接将 cursor 提升至 snapshot.seq。
  - **影响**：在恢复后尚未产生新事件的窗口打开查看终端，已有公开对话不会展示，也没有客户端历史查询命令补取。这遗漏了方案要求的快照补齐行为。
  - **建议**：将“已有序号但内存事件为空”识别为需要快照补齐，或在首次连接时展示公开历史，并避免与事件重放重复。

**Unverified risks**：

- **快照身份核验，涉及 T1–T7**：我在审查前后比较了可用的 scoped diff，任务面板和夹具差异一致，未观察到漂移；共享 Task 库也没有工作区差异。但只读工具不能重算 manifest/file SHA256 或 Git 对象身份，未跟踪文件的完整身份仍依赖提供方核验。**阻断最终按该冻结快照采信，直至主 Agent 再次执行 `check-evidence`**；这不是已确认的内容漂移。
- 全部模型提供商、Bun 宿主、硬件鼠标输入及真实业务完成判断未验证。与已声明首版边界一致，**不新增 Target 阻断项**。

**Checks performed**：读取审查契约、完整来源方案、任务目标和快照清单；静态追踪创建、调度、投递、暂停、恢复、生命周期和客户端同步路径；核对 SDK 的发送消息及会话替换调用路径；审查相关 diff。没有执行测试、冒烟、CLI、类型检查或文件修改。

**Author evidence examined**：读取三组冒烟结果及其脚本、日历观察、静态检查和打包预览。现有证据覆盖有效计划修改与会话文件恢复，但没有覆盖“无效计划修改后保持原计划”或“恢复后客户端显示已有历史”。这些均为继承证据，并非本 Reviewer 重跑结果。

**Coverage limits**：未审查无关工作区改动、README 既有重写或全部 SDK 内部实现；未独立复现上述路径，发现依据为具体源码和调用关系。

**Merge verdict：BLOCK**。TR-1 需要修复；本轮仅提供反馈，不授予批准或完成状态。