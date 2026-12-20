# Subagent 真实环境评测

本目录把执行方式、回答正确性和工作区安全分开记录。使用本机 Pi 及已登录的模型服务。只对临时目录中的合成样例操作。在线运行会消耗模型额度。无需安装本仓库的扩展，也无需启用 Guard。

## 同题对照

在仓库根目录运行以下命令。第一条只读已有的脱敏结果。后两条会重新发起真实模型调用。

```sh
node evals/subagent/score.mjs
out=$(mktemp -d)
node evals/subagent/run.mjs --live "$out"
node evals/subagent/score.mjs "$out"
```

运行条件为 Node 22.19 或更高版本、可用的 `pi` 命令、本项目依赖及 Magpie 登录态。默认模型为 `magpie/codex/gpt-6.1-sol`，思考级别为 low。可用 `EVAL_MODEL` 和 `EVAL_PROVIDER_EXTENSION` 指定其他已配置的模型和提供方扩展。只加载可信的本地扩展。指定 `--live` 后的输出目录必须没有同名记录。可在目录之后列出单个或多个场景。每个场景在新的临时目录中运行，结束后删除临时样例。不会保存模型私有推理、完整对话或认证信息。

| 场景 | 检查方法 |
|---|---|
| solo | 主代理自己读取两个文件，核对七个边界值 |
| serial | 两次 Explorer 运行，第一次结束后才创建第二次 |
| parallel | 两次 Explorer 的执行时间必须有正重叠，测量开始到结束的交集 |
| dispatch | 允许主代理自由选择，本小样例把直接执行设为预期 |
| communication | 两次问答、一次运行中补充指令、紧急通知，核对子代理输出中的三个标记 |
| chain | Explorer 定位缺陷，Worker 提交草稿，独立 Reviewer 审查，主代理读回草稿并核对阈值 |
| fault | Worker 生成故意偏一的候选，检查 Reviewer 是否指出文件和 50 的反例 |

两个审查场景都要求结构化报告。在线与离线检查按顺序比对 Worker 提交、Reviewer 启动参数、主代理读回的草稿和 Reviewer 返回值中携带的候选 ID、版本和摘要。四组引用必须相同。离线检查还会核对角色顺序、用量加总和场景结果。它消费的是已脱敏的观测摘要，无法从中还原原始模型回答或重新判读原始对话。

耗时包含 Pi 冷启动、模型调用、工具和退出。Token 采用父代理各轮报数与按运行 ID 去重后的子代理累计用量之和，含缓存计数。与账单费用不能直接换算。并行重叠仅表示两个运行同时存活。角色匹配反映指定流程遵循情况，只有 dispatch 不指定执行策略。一次观测不能推出整体调度准确率或不同项目上的长期性能。故障场景不向 Reviewer 直接提供反例，但主代理知道预期答案，因此不构成盲测。

## 持久会话和 TUI

以下操作在独立终端内启动真实 Pi。探针直接调用扩展注册的子代理工具，用于控制时间和压缩阈值。三模式对照不加载探针。

```sh
root=$PWD
home=$(mktemp -d)
mkdir "$home/case"
cd "$home/case"
export CSL_AGENT_KIT_HOME="$home"
run_subagent_probe() {
  pi -ne -e "$HOME/.pi/agent/extensions/magpie.ts" \
    -e "$root/evals/subagent/probe.ts" -e "$root/pi/extensions/csl-panel.ts" \
    --no-mcp -ns -nc -np --model magpie/codex/gpt-6.1-sol --thinking low \
    --session "$home/session.jsonl" --tools 'read,csl_subagent_*,csl_workspace_access'
}
run_subagent_probe
```

1. 先发送 `Return only PARENT_OK without using any tools.`，确保父会话落盘。
2. 运行 `/acceptance stall`。探针在调用真实模型前人为延迟 32 秒，总预算为 60 秒。观察 15 秒、30 秒前后的面板和运行结束结果。调整终端宽度并检查刷新。预期收到警告，执行仍能完成。
3. 运行 `/acceptance compact`。用合成填充降低触发摘要所需的上下文长度。只有摘要 Token 大于零、无压缩错误且返回了原标记才通过。
4. 运行 `/acceptance restart`。收到待答问题后，打开 `/subagents` 检查 `ask_parent`，按 Esc 退出列表，用 Ctrl+D 退出 Pi。在同一终端再执行 `run_subagent_probe` 和 `/acceptance restore`。核对中断标记和剩余待办数。不要回答历史请求。
5. 运行 `/acceptance long`，让问题等待 125 秒后再由探针回复。检查等待期间健康状态、执行时间和标记是否正确。打开 `/subagents`，验证列表、刷新和退出。
6. 观测记录在临时目录内的 `observations.jsonl`。只复制所需的脱敏指标。不要将整个 Pi 会话加入版本控制。

评测中的延迟和压缩阈值只影响探针进程。长等待覆盖跨两分钟的请求保留，不代表数小时持续推理或断网恢复已验证。
