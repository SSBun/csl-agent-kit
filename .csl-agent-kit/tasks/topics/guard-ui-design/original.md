# Guard UI 设计

- Schema: topic/v1
- Id: guard-ui-design
- State: Active
- Revision: dc32a7750d8860cfcfae20bc6b450c23005a90b9c6b08071dc32fa3e9bd39589

## Scope

维护 CSL Agent Kit 中 Pi Guard 的 UI 设计，覆盖 Guards 面板、底部状态栏、聊天浮窗、命令提示、配置及状态反馈。排除与界面无关的监督调度和投递算法。

## Spec Context

UI-1：状态通过图标、英文标签和颜色共同表达；支持深浅主题。无 Guard 实例的底栏使用静态 ○ Idle，深色 #94a3b8、浅色 #475569，保留点击创建行为。

UI-2：面板、底栏和聊天浮窗的入口与状态反馈应保持一致。保留已有单实例、多实例选择和显式启动监督边界。

UI-3：最新浮层设计方向为英文界面、固定顶部状态与配置面板、分层配色、独立滚动消息和输入区域；HTML 与原生终端原型使用示例数据，正式接入须由独立任务授权及验证。

UI-4：关联预览用于设计比较及追溯。旧版方案不自动成为当前实现要求；HTML 不等于已落地的终端行为。后续设计变更需要记录具体采用的材料与范围。

## Decisions

保留全部预览在原任务 artifacts 中，以 reference 资源链接收录；不复制、搬移或覆盖文件。既有任务以 history 方式收录，不改变其状态、证据和授权；本次整理任务为 maintenance 成员。其他正在执行的任务只建立参考关联，不替其采用新规范。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |
| [浮层新版：固定状态与配置面板](<../artifacts/guard-overlay-html-redesign/specs/guard-overlay.html>) | reference | 最新独立英文浮层设计；示例交互，不代表已接入运行界面。 | - |
| [会话状态图标与深浅配色（含 Idle）](<../artifacts/preview-guard-status-icons-and-colors/specs/guard-status-icons.html>) | reference | 十二种实例状态及 Idle 空状态的图标、标签与配色预览。 | - |
| [聊天浮窗组件与消息类型](<../artifacts/preview-guard-overlay-components/specs/guard-overlay.html>) | reference | 较早组件方案，包含消息、工具、警告、输入与命令补全，用于追溯比较。 | - |
| [Guards 面板 A/B/C 配色比较](<../artifacts/prefer-overlay-for-guard-chat/specs/guard-panel-colors.html>) | reference | 早期配色比较；原任务采用 A 方案，其他选项保留为设计历史。 | - |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [Guard 浮层单文件 HTML 设计评审](<../tasks/guard-overlay-html-redesign.md>) | history | self:guard-overlay-html-redesign | 新版英文浮层 HTML 与固定状态配置面板 | local |
| [预览 Guard 会话状态的颜色与图标](<../tasks/preview-guard-status-icons-and-colors.md>) | history | self:preview-guard-status-icons-and-colors | 状态图标与深浅主题设计稿 | local |
| [把 Guard 状态图标和配色应用到 Pi 面板与状态栏](<../tasks/apply-guard-status-icons-and-colors.md>) | history | self:apply-guard-status-icons-and-colors | 状态样式应用与 Idle 空状态实现 | local |
| [用单页 HTML 展示 Guard 聊天浮窗组件与对比设计](<../tasks/preview-guard-overlay-components.md>) | history | self:preview-guard-overlay-components | 浮窗组件与消息类型设计稿 | local |
| [让 Pi 的 Guard 默认入口统一打开聊天浮窗](<../tasks/prefer-overlay-for-guard-chat.md>) | history | self:prefer-overlay-for-guard-chat | 浮窗默认入口与面板配色决策 | local |
| [Guard 原生终端浮层原型](<../tasks/guard-terminal-prototype.md>) | history | self:guard-terminal-prototype | HTML 信息结构到原生终端的独立原型 | local |
| [Guard 终端原型多类型消息样例](<../tasks/guard-preview-message-gallery.md>) | history | self:guard-preview-message-gallery | 原生终端多类型消息样例；仅参考，不改变原任务状态 | local |
| [核对 Guard 聊天设计在 Pi 终端中的可实现性](<../tasks/verify-pi-guard-overlay-design-feasibility.md>) | history | self:verify-pi-guard-overlay-design-feasibility | HTML 到终端组件的可行性与适配边界 | local |
| [点击 Pi 的 Guard 状态在原会话中打开浮窗](<../tasks/open-guard-overlay-from-status.md>) | history | self:open-guard-overlay-from-status | 底栏点击与创建表单交互 | local |
| [新增 Guard 状态栏入口与会话内部署](<../tasks/add-guard-status-bar-entry.md>) | history | self:add-guard-status-bar-entry | 底栏入口和实际鼠标交互历史 | local |
| [为 Guard 聊天浮窗添加命令补全和参数提示](<../tasks/guard-chat-command-autocomplete.md>) | history | self:guard-chat-command-autocomplete | 浮窗命令补全与参数提示 | local |
| [为 Pi Guard 显示子命令提示](<../tasks/show-guard-subcommands.md>) | history | self:show-guard-subcommands | 主输入框 Guard 子命令提示 | local |
| [定位 Guard 浮窗只读和目标等待状态的原因](<../tasks/diagnose-guard-read-only-overlay.md>) | history | self:diagnose-guard-read-only-overlay | 只读、等待状态与标题刷新问题的解释 | local |
| [为 Guard 会话添加模型与思考等级配置](<../tasks/guard-model-thinking-selector.md>) | history | self:guard-model-thinking-selector | 模型及 thinking 选择界面；仅参考，不改变阻塞状态 | local |
| [从 Guard 浮窗完成监督控制与故障恢复](<../tasks/recover-guard-from-overlay.md>) | history | self:recover-guard-from-overlay | 浮窗控制与恢复反馈；仅参考，不介入正在执行的任务 | local |
| [支持从任意 Guard 状态恢复监督](<../tasks/guard-resume-from-any-state.md>) | history | self:guard-resume-from-any-state | 恢复命令及浮窗提示边界；仅参考，不改变阻塞状态 | local |
| [将 Guard 快捷键改为 Command Shift G](<../tasks/change-guard-command-shortcut.md>) | history | self:change-guard-command-shortcut | 早期快捷键入口历史，后续底栏入口已替代 | local |
| [实现 Pi Session Guard 与统一监控面板](<../tasks/implement-pi-session-guard.md>) | history | self:implement-pi-session-guard | 统一监控面板与 Guard 查看界面的初始来源 | local |
| [建立 Guard UI 设计 Topic 并收录相关任务与 HTML 预览](<../tasks/organize-guard-ui-design-topic.md>) | member | self:organize-guard-ui-design-topic | 创建 UI 设计 Topic 并收录相关任务和 HTML 预览 | local |
