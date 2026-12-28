# Guard 状态栏入口自检

## 要求与范围

用户要求移除快捷键，在 Pi 底部状态行显示 Guard。未创建时默认 idle；点击进入 Guard 会话，在其中配置并显式启动；已有实例复用，保留其他状态信息和原生命周期能力。用户确认完整目标后，选择并自行切换 fullscreen，再要求继续实施。

本轮产品范围为八个文件，见 `static-check.json` 的 files；`change.patch` 以本轮开始时的真实工作树副本为基线。保留同文件既有 Guard 实现和其他未提交改动。未修改宿主安装、模型配置、真实业务 Guard、Memory、README、Skill 包或 Git 提交。

## T1：状态栏入口与无部署默认值

`csl-guard` 的 session_start 写入 `🛡 Guard · idle`，没有 Guard 快捷键注册。状态栏适配器只包装既有 Footer 容器的渲染观察及命中区域，原输出保持不变；容器子组件被其他扩展替换后，处理仍生效。其他鼠标区域沿用原处理，Guard 手势的 release 不再泄漏。

`footer-smoke-result.json`：真实 SDK 加载无错误，快捷键为零；真实 TuiAltScreen、原生 Footer 与视口布局完成 SGR 按下/释放/点击派发，入口可触发。原状态内容、原 Footer 输出、替换 Footer、18 列宽度及卸载恢复均通过。该脚本截获导航调用以避免操作用户窗口，未验证硬件鼠标。

`entry-smoke-result.json`：打开和配置时 Guard 数量、模型调用数均为零。部署草稿不属于 Guard 目录，不拥有监督执行进程、SDK 会话或自动监督计时器。点击后主会话桥接的心跳只提供控制连接，不是自动监督。

## T2：部署窗口、显式启动与会话交接

`/guard` 或状态栏点击调用同一入口。无实例时通过 Rex 打开部署客户端，配置草稿由主会话持有；仅独占写入连接可配置或启动。`/setup` 逐项收集目标、职责与完成条件，`/configure` 保存草稿，`/start` 或明确“启动”请求调用原 Guard create 路径。成功后同一客户端进程交接至原 Guard viewer。

`entry-smoke-result.json`：逐项向导保存、取消保留原稿、无效计划原子拒绝、idle 阶段 reload 后重连与草稿保留通过。显式启动后产生一个 Guard，同一窗口可普通对话；重复输入与已部署后的重复请求均不创建第二实例。目标停止、等待用户、未知投递、旧 owner、错误凭据和只读连接均被拒绝。原生 pause/resume/stop/restart 在交接后通过。主会话退出后不能重新打开控制器；初始化与退出并发时，启动被拒绝且控制服务器与心跳均已清理。

`rex-entry-result.json`：真实 Rex 隔离会话内打开 idle 窗口，捕获实际输出含 /setup 与 /start；并发点击返回相同 block，已连接窗口复用，关闭后可重新打开，全程 Guard 数量和模型调用为零。首次探针的 capture 未指定临时会话，导致查找失败，已清理；后续探针与新增导航检查显式指定所属会话后通过。最终 Rex 列表只剩原用户会话。

## T3：现有实例与其他信息

单个 Guard 直接进入原 viewer；多个实例使用选择菜单，显示各自 phase，未重建控制逻辑。状态栏从实际 summary 生成 phase；/guard manage 保留原菜单，独立创建、配置和生命周期工具不变。现有 Guard 的 daemon 和监督提示没有修改。

原 Footer 的输出字节比较与其他状态内容观察通过；子组件替换后仍可点击，其他点击处理保持可调用。原主 Agent create 默认参数语义保留；新增 preserveTargetHold 仅供部署入口使用。重复部署请求若已有停止实例，只复用该实例而不恢复监督。

## 检查与限制

`static-check.json`：八个产品文件行尾检查、五个 JavaScript 文件语法、Pi 1.8.0 类型声明下的严格 TypeScript 检查和指南本地链接通过。五个基线副本哈希保持一致。

未运行单元测试、项目测试套件、npm run check 或 check:cli。隔离部署验证只调用本机确定性模型服务两次，无外部模型调用和业务提示投递。范围限本机 macOS/Rex、Node 22.22.3、Pi 1.8.0；真实业务模型、所有提供商、其他宿主和硬件鼠标未验证。没有操作或重启用户现有 Guard。

Footer 适配依赖已检查的 Pi 1.8 容器布局；未来宿主改变挂载顺序时会明确提示使用 /guard。当前会话需用户执行 /reload 加载本轮扩展，源码修改不证明当前会话已经生效。
