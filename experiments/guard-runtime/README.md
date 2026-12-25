# Guard 主会话隔离验证

在仓库根目录运行。`PI_SDK` 指向 Pi 1.10 安装目录内 `@earendil-works/pi-coding-agent/dist/index.js` 的绝对路径。使用 Node.js 22.22 或更高版本。脚本在临时目录中运行，不加载用户设置。所有自动工作都在同一个 Pi 主会话内执行。

```sh
node experiments/guard-runtime/embedded-smoke.mjs "$PI_SDK" 10
for scenario in claim missing blocked; do
  node experiments/guard-runtime/embedded-smoke.mjs "$PI_SDK" 2 "$scenario"
done
for scenario in multi panel tree stop tamper compact crash task pause cancel revise failed-write; do
  node experiments/guard-runtime/cutover.mjs "$PI_SDK" "$scenario"
done
```

`failed-write` 在写入后抛出错误，模拟端点准备再次请求写入。验证只有一次写入且收到错误后没有下一次推理。`pause`、`cancel`、`revise` 在模型响应前从独立 CLI 进程改变任务状态，核实旧批次的工具没有执行。`task` 在临时任务库依次完成三个步骤，核实缺少独立审查时达到轮数上限也不能通过验收。`multi` 同时到期两个计划。`panel` 使用真实 Pi 主题和浮窗组件，在模拟终端中渲染并发送按键。`tree` 切换分支。`stop` 在模型响应前停止。`tamper` 尝试由自动轮次停止计划。`compact` 在两次读取之间压缩历史。`crash` 启动临时 Pi 宿主子进程，在它追加一个字符后立即向自身发送 SIGKILL。外层脚本重开同一会话，核实文件内容、未知状态和模型调用数。不要直接调用内部场景 `crash-child`。

以上场景使用脚本化模型。`live` 和 `live-repeat` 先使用脚本配置计划，再将自动轮次发送给本机 `127.0.0.1:11434` 的 `qwen3.5:2b`。后者运行三轮。`live-read-only` 仅向模型暴露读取工具，用于排查工具选择。真实模型结果可能变化。

`node --experimental-strip-types experiments/guard-runtime/rollback.mjs` 从仓库历史读取切换前的存储模块，在临时目录模拟旧投递、锁冲突和连续两次进程退出。它只终止脚本自己的临时子进程，不会启动旧监督服务。不要单独调用内部故障注入参数。

`/guard-preview`、`/guard-preview working` 和 `/guard-preview runtime` 显示同一份内存示例。预览操作不会修改真实计划。要查看当前会话的执行记录，请使用 `/guard`。
