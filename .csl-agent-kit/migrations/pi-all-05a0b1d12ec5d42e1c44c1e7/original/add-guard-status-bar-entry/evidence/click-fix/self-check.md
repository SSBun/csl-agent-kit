# Guard 点击无响应修复自检

## 用户场景与复现

用户在已切换 fullscreen 且已显示新 Guard 状态的实际 Pi 会话中点击后，看不到进入 Guard 会话。该反馈重开原任务，T4 修复同一已接受目标。

真实 InteractiveMode 的初始化、reload 和模式切换均能响应合成 SGR 点击，见 native-host.mjs 与 native-host-result.json。当前 Rex 精确窗口的坐标点击创建了 Guard idle 页签，但截图仍保留工作页签；Rex 后端列表确认窗口已创建。对所属 app client 显式执行 session.select 后，截图显示 Guard idle 和配置/启动命令。因此失败不是源码缺失或鼠标绑定缺失，而是把后端开窗/焦点当成了客户端的可见页签选择。

## 实际修改

只修改 bin/guards/navigation.js 与 pi/GUARDS.md。导航通过来源 block 的 owner 定位 Rex client，核实目标 session/window 后执行客户端 session.select。新建、复用及返回路径共用该呈现步骤。没有 client 的无界面来源仍保留后端 focus，不推测另一个 app。没有改权限配置。

已有窗口的存在检查与呈现步骤分开：窗口不存在才允许新建；客户端控制拒绝、连接中断或选择失败直接返回错误。新建后先保存 block 缓存，再请求呈现，避免选择失败后重复创建。此拒绝分支本轮做静态追踪，未通过修改用户权限制造失败。

## 验证结果

- 真实 GUI 链路：独立 Rex 会话运行实际 InteractiveMode、当前 Guard 扩展及修复后的导航，使用 cua-driver 的窗口坐标鼠标事件点击状态栏。Rex app 最终显示该临时会话的 Guard idle 页签，截图含 /setup、/start。见 probe-before.png、probe-settled.png、native-rex-host.mjs、gui-result.json。
- 数据边界：临时目标的 Guard 定义数为零，模型调用为零，无配置、启动或业务操作。清理了临时 Rex 会话和数据目录，只结束本轮 cua-driver session，没有停止共享服务。
- GUI 复用尝试：后续点击时窗口已被切到其他会话，该次不计通过并停止继续输入。新建的完整 GUI 链路已独立成立；不把该中断包装成复用的完整 GUI 验证。
- 后端复用回归：无 app owner 的独立 Rex 会话中，并发开窗去重、已连接窗口复用和关闭重开通过。探针先验证来源没有 app owner，拒绝操作已连接用户 app 的来源；不把这一后端结果说成 GUI 复用观察。见 rex-entry-regression.cjs、rex-entry-result.json。
- 静态核验：navigation.js 语法、Pi 1.8 类型声明下 strict TypeScript、Markdown 链接及差异检查通过。六个未改产品文件逐一与前轮快照哈希相同，指南基线也与已审版本匹配。见 verification.cjs、verification-result.json、scope-proof.json。
- 本轮投影差异见 change.patch，基线为 click-fix/before 中的已交付版本。前一轮部署/生命周期证据仅继承未改路径，不代替此次实际 GUI 证据。

## 限制

覆盖 macOS、Rex app 1.0.0/server 1.0.1、Pi 1.8.0、Node 22.22.3。使用真实应用的窗口鼠标事件和截图，未使用物理硬件鼠标。未运行单元测试、项目测试、npm run check 或 check:cli；未调用真实业务模型。没有启动用户实际 Guard，也没有向工作 Agent 投递业务命令。

用户当前主 Pi 需 /reload 加载修改后的导航。已经运行的查看客户端仍是原进程的代码，源码修改不代表其立即换版。本轮修复当前主会话的状态栏打开路径，不自动重启任何 Guard。
