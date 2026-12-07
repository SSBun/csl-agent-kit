# Pi Session Guard

Session Guard 监督一个正在运行的 Pi 工作会话。每个 Guard 有独立的 daemon、持久 Agent 会话、角色、目标和计时器。它先检查目标状态与公开证据，再决定是否发送继续提示。提示带有 Guard 来源，沿用目标已有授权。

这是首版 macOS/Rex 实现。需要 Node.js 22.19 或更高版本、提供 `ModelRuntime` 和 `agent_settled` 的 Pi SDK，以及可运行的 `rex` CLI。daemon 使用当前 Pi 安装的 SDK，版本不匹配时拒绝连接；不会静默换模型。Bun 编译单文件宿主未验证。

## 创建与查看

正常加载本包时，`csl-panel`、`csl-task-overlay` 和 `csl-guard` 一起被发现。若手动筛选扩展，应保留这三个入口。更新源码不会自动刷新已运行会话；首次加载需要 Pi `/reload` 或新会话。Guard 不会自动为已有任务创建。

在需要监督的工作会话中运行：

```text
/guard create
```

向导逐项收集名称、角色、目标、完成条件、职责和间隔。也可用一行 JSON 创建，适用于非交互入口：

```text
/guard create {"name":"交付监督","role":"检查交付条件","goal":"监督当前任务完成","responsibilities":["检查未满足的条件并提出具体下一步"],"completionCriteria":["约定的交付条件都有可见证据"],"schedule":{"intervalSeconds":300}}
```

默认记录创建时主会话的模型和思考级别，之后主会话切换模型不会改变已有 Guard。可在创建 JSON 中指定 `model: {"provider":"提供商","id":"模型ID"}` 和 `thinkingLevel`。模型及认证由 SDK 配置解析；仅由主会话扩展临时注册、在独立 SDK 中不可用的模型会明确报错，需要显式选择可用模型。

```text
/guard list
/guard inspect <完整ID>
/guard open <完整ID>
/guard back <完整ID>
```

统一面板固定先显示任务/Topic，再显示 Guard。默认最多三行，其余通过 `/guard list` 查看。每行显示名称、角色、状态、下次唤醒和最近行动。`sleeping` 表示有下一次计时唤醒，只有事件 hook 时显示 `watching`。`fullscreen` 模式可点击 Guard 行；regular 模式使用命令、`/guard` 选择菜单或 `Ctrl+Shift+G`。不要求 regular 模式接管终端鼠标。

`open` 创建或聚焦连接同一 daemon 的查看终端。再次打开会复用已连接客户端，不创建第二个 Agent 执行者。一个客户端可输入，其余客户端只读。Guard 不可达时显示 `disconnected`，普通打开不会重启它。

## 暂停、恢复与停止

```text
/guard pause <完整ID>
/guard resume <完整ID>
/guard stop <完整ID>
/guard delete <完整ID>
```

| 操作 | 效果 |
| --- | --- |
| 关闭查看终端或 `/detach` | 仅断开查看，Guard 与 timer 继续运行 |
| pause | 停止自动唤醒与干预，保留 daemon；仍可人工对话 |
| resume | 用户显式恢复监督；重查目标并重设无进展计数 |
| stop | 取消 timer、终止当前 Guard 轮次、保存并退出 daemon |
| delete | 确认停止后移除定义，保留会话和投递账本 |

主会话退出或切换到另一个会话时停止其全部 Guard。主进程异常消失后，Guard 通过父实例身份与控制通道租约退出；连续断线窗口为 20 秒，停止当前轮次的期限为 5 秒。`/reload` 允许同进程、同会话重连，保留 daemon 和 timer。

重新进入旧工作会话只展示旧记录，不自动启动 Guard。显式 `resume` 可在旧执行进程已确认退出、目标绑定一致且无未知投递时恢复原 Guard 会话；恢复使用新的执行 generation。系统启动项、跨机器访问和递归 Guard 不在本版范围内。

查看终端提供以下输入：

```text
/guard back
/detach
/pause
/stop
/schedule {"intervalSeconds":600}
/configure {"role":"交付复核","responsibilities":["检查约定的完成证据"]}
```

普通文字发送给该 Guard。人工输入优先于尚未执行的自动唤醒，按串行队列处理，接收后先记录输入回执。崩溃后未确认的输入保留为 `unknown`，不会自动重放。恢复监督须从目标终端运行 `/guard resume`。修改角色、目标、职责或完成条件需要等待 Guard 当前轮次结束。

主终端也支持 `/guard schedule <ID> <JSON>` 和 `/guard configure <ID> <JSON>`。

## 定时与事件

每个 Guard 最多一个 timer，支持 10 秒至 365 天的间隔，或五字段数字 cron：

```text
/guard schedule <完整ID> {"cron":"*/10 9-18 * * 1-5","timeZone":"Asia/Shanghai"}
```

cron 支持数字、`*`、逗号列表、范围和步长。字段依次为分钟、小时、日、月、星期；星期日可写 0 或 7。不支持秒字段、英文月份/星期名、`L`、`W` 或 `#`。日和星期都受限制时采用“任一匹配”；不存在的本地时间跳过，夏令时重复时间按实际 UTC 时刻处理。不存在五年内触发点的表达式会被拒绝。

默认 hooks 为 `timer`、`target_settled`、`target_error`。创建 JSON 中的 `hooks` 可显式筛选。普通工具错误和 token 更新不会反复唤醒模型。定时与状态事件合并，同一 Guard 最多运行一轮；单轮模型期限为两分钟，失败后停止自动监督，需要用户处理。

## 干预规则与排查

- 目标忙碌时等待，不发送 steer；等待用户时不代替确认；用户主动中止后暂停干预。
- 只有可见证据满足完成条件才停止为已完成。连续两次已消费的干预没有实质进展，进入 `needs_attention` 并停止自动催促。
- 多 Guard 的提示经同一目标 inbox 串行去重。发出前复查目标身份、revision 和状态；陈旧请求被丢弃。
- `settled` 只表示目标这一轮结束，不等于业务目标完成。
- 已提交提示未观察到接收、桥接重连时无法确定旧投递结果等情况保留为 `unknown`。该 Guard 的自动干预停止，`resume` 不会清空记录或重发。先检查目标实际历史和产物；明确处理结果后，由用户决定是否停止旧 Guard 并创建新的监督。

Guard 默认仅有五个监督工具：状态读取、分页公开历史、请求提示、更新自身计时计划及报告。它没有 bash、任意文件写入或外部发布工具。daemon 的独立进程不是操作系统安全沙箱；不要把不可信扩展加载到 Pi 宿主中。

数据位于 `$CSL_AGENT_KIT_HOME/guards/`，默认 `~/.csl-agent-kit/guards/`。配置、输入回执、会话和未知投递保留；不直接修改目标 Pi JSONL。控制通道使用仅当前用户可访问的 Unix socket、认证 token、版本和执行身份。自定义数据根太长而超过 Unix socket 路径限制时，创建会明确报错，需改用较短的用户数据根。

首轮验证使用 Pi SDK 1.8.0、真实本机 daemon/SDK 会话、模拟模型及 Rex 查看终端。它覆盖生命周期和投递规则，不代表已验证所有模型提供商、所有终端或真实业务任务的完成判断。未运行单元测试或项目测试套件。
