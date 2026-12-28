# Pi Guard 聊天浮窗自检

## 需求与版本

用户先要求 Pi 命令打开 Guard 会话，随后明确采用 /guard chat，并要求在当前会话中呈现独立浮动聊天窗口。当前目标是同一 Guard 的历史与人工对话、关闭返回、上下文隔离及不依赖 Rex；不自动部署，不改变实际业务任务或既有授权。Rex 窗口入口保留。

本轮四个产品文件为 pi/lib/guard-chat.ts、pi/extensions/csl-guard.ts、bin/guards/client.js、pi/GUARDS.md。投影差异针对 evidence/before 中本任务开始时的实际工作树，不能用 HEAD 将前序 Guard 工作算入本任务。当前文件哈希在 static-result.json；最后一次真实 SDK 隔离观察见 floating-smoke-result.json。

## T1 — 原生 Pi 浮窗与真实 Guard 对话

入口是 guard 命令的 chat 分支。非 TUI 模式拒绝，不调用 Rex；有指定 ID 时校验当前目标的 Guard，单实例直接连接，多实例使用选择器。showGuardChat 使用 ctx.ui.custom 的原生 overlay，在原画面上呈现 GuardChat，并把焦点交给内置 Editor；没有会话切换、第二个 TUI renderer 或第二个 Guard Agent。

浮窗通过既有 client.main 的无终端输入选项连接同一个私有 IPC。已有 attach、写入 token、生命周期控制身份、输入串行队列与未知结果不重放规则保留。历史来自 Guard 实际 SDK 的公开 snapshot.history，最多 20 条、每条 1000 字符；初次打开与重新连接使用快照，后续显示文本事件，完成后用当前快照恢复完整的公开历史。模型内部思考不在协议的公开历史中。输出复用 runtime.clean，Guard 名称与消息均做终端控制字符清理。

真实 Pi 1.8.0 InteractiveMode、实际 Guard 执行进程及本机确定性 SSE 模型完成了命令打开、流式回复、历史重开、32 列缩放、翻页与 fullscreen 鼠标关闭。探针删除 REX_BLOCK，并拦截所有 Rex execFile 调用，计数为零。主会话消息数与草稿前后相同。模型调用共三次，均为合成 Guard 的人工输入；未调用真实业务模型。截图载体为 SDK 实际渲染的 idle-screen.txt、chat-screen.txt，终端传输使用内存实现，不将其冒充物理终端或硬件输入验证。

## T2 — 返回、生命周期及输入边界

Esc、Ctrl+C、关闭按钮及浮窗内 /guard back 结束原生 overlay。dispose 中止该查看连接、移除取消监听，不停止 daemon。连接尚未完成时关闭会通过 AbortSignal 释放后续句柄。session_shutdown 关闭浮窗，原有主会话退出清理仍由既有桥负责。

隔离观察确认：关闭后正在生成的人工回复继续完成，重新打开能读到结果；Guard generation 与持久 sessionFile 保持同一实例。readonly 连接不能发送模型消息，拒绝后恢复原输入；已有其他可写查看器时浮窗保持只读。停止请求未确认期间的再次回车只提示草稿未发送，不排队重放，也不覆盖正在编辑的新草稿。没有给浮窗进程注册 SIGINT/SIGTERM/SIGHUP 监听。当前主 Agent 消息与原编辑草稿均保留。

Pi 的 ExtensionRunner 把 custom 计入 ui_prompt_start/end。浮窗因此保持目标 waiting_user，原有 TARGET_HELD 检查仍阻止恢复/重启，不绕过等待或停止条件。验证在 regular 模式通过浮窗停止 Guard、观察重启拒绝，关闭浮窗后由主会话显式重启同一 Guard，再连接到原持久历史；并保留 Rex/CLI 查看器原来的行为。该使用边界已写入提示与指南。

## T3 — idle 与兼容

没有 Guard 时只显示 idle 说明，不启动目标桥、Guard SDK、计时器或模型。原 /guard、/guard open、状态栏、管理菜单与 guard_manage 的 Rex 行为未改。现有部署客户端仍调用 client.main(targetId, guardId)，默认选项继续使用 readline/标准输出，新增返回句柄不被它消费。实际 Node CLI 查看器回归完成输入、模型回复、/detach 与正常退出。

## 核验与限制

- 严格类型检查针对当前 Pi 1.8.0 的实际声明，client.js 语法、四文件空白、Markdown 链接和 npm pack dry-run 资源检查通过。
- 首轮 20 秒类型检查超时，后续限定检查通过。类型检查还发现并修正了一个提交键位 ID；失败结果不计通过。
- 初轮探针修正了 hooks=[] 的 watching 前提及 regular 的渲染缓存字段。真实集成中发现并修复连接句柄就绪、请求处理中提示、内置 Editor 提交后自动清空与失败草稿恢复的问题。当前完整一轮结果通过。
- 验证使用 macOS、Node 22.22.3、Pi 1.8.0、隔离数据和本机合成模型；未运行单元/项目测试、npm run check、check:cli 或嵌套宿主 CLI。
- 未验证物理键盘、真实终端应用、IME 候选窗、所有提供商、其他 SDK/平台；停止的 Guard 显示状态与控制提示，恢复后再连接公开历史。
- 用户当前 Pi 尚未重新加载，本轮未对实际 Guard 或当前工作会话投递业务命令。加载新命令需在主 Pi /reload；未提交、推送或发布。
