# 隔离运行调度样本

从仓库根目录运行。使用可信的本机 Pi、Provider 扩展和当前检出版本。需要 Node 22.19 以上版本和已安装的项目依赖。默认使用 `pi`、用户目录中的 `.pi/agent/extensions/magpie.ts` 和 `magpie/codex/gpt-6.1-sol`。用 `EVAL_PI`、`EVAL_PROVIDER_EXTENSION` 和 `EVAL_MODEL` 显式选择其他版本。Provider、CLI 和凭据需预先可用。仅在受信任的本地环境使用。

## 离线准备

```sh
node evals/subagent/runner.mjs prepare
node evals/subagent/runner.mjs probe
out=$(mktemp -d)
node evals/subagent/runner.mjs init "$out/batch" 1
node evals/subagent/runner.mjs status "$out/batch"
printf '[]\n' > "$out/verdicts.json"
node evals/subagent/runner.mjs report "$out/batch" "$out/verdicts.json"
```

`prepare` 逐项生成 60 份临时工作区，检查文件和审查快照后清理。`probe` 分别启动普通和独立审查模式的 Pi RPC，只请求 `get_state`，不发送题目。它能确认扩展就绪、模型、思考等级和工具集合，不能验证推理、子代理完成或使用量。Provider 启动时可能访问自身服务。

`init` 要求仓库外尚不存在的目录，最后一个参数为 1 至 100 轮。每轮 60 项。环境摘要绑定调度矩阵、Pi 版本、项目 SDK 版本、Node、Provider 入口内容、模型、预算和选定源码。不会锁定所有外部依赖、远端模型权重或用户配置。更换这些条件时应建立新批次。旧批次需要原环境才能通过运行器读取。采集器代码变更会改变行版本，不要与旧行混用。

## 单项真实采集

必须先获真实模型调用授权。自行从 `status` 选择一个 `new` 样本，将完整标识赋给 `sample`。以下命令会消耗模型额度。

```sh
node evals/subagent/runner.mjs live "$out/batch" "$sample" --live
```

每次只运行一项。按平台限制安排调用，出现限流应停止。先独占创建样本目录，再启动 Pi。`interrupted` 表示已经占用、没有最终行。不要自动重试，先核实费用和中断原因。`recorded` 只表示有行，结果以报告为准。未产出行的样本列入缺失分母。报告不启动模型。按 [判定格式](observe.md) 为 `pending` 样本提供人工核对的 verdicts 数组，重复运行 `report` 即可。将最终答案单独匿名交给盲审人员，隐藏模式和目录名。

## 隔离与预算

每个样本使用全新临时目录、独立 CSL 数据目录和无持久会话的 Pi。关闭自动扩展发现、上下文文件、技能、模板和 MCP。模型只能通过限定的工具读取样例、发起最多四次只读委派和管理本轮运行。禁止目录授权、额外文件批准、Worker 和可调用外部工具的 Agent。Reviewer 只接受本轮的完整文件集合和已建立的独立任务快照，回收后复核登记的真实反馈。主代理按回复结束事件累计 20 万 Token，子代理每次上限 12 万 Token、20 轮、180 秒，按轮次检查，可能超出最后一轮用量。单次 RPC 最长 300 秒，输出上限 32 MiB。以上限制不能作为费用硬上限。

这是模型工具层隔离。宿主进程仍使用本机环境、Pi 配置和 Provider 凭据，不能用于运行不可信扩展。只通过管道传入原始事件，不在批次目录保存原始轨迹。批次内的 `answer.json` 含模型最终回答，`row.json` 含脱敏统计。回答可能复述样例或包含敏感内容，限制访问，禁止提交。临时目录在正常退出和可捕获异常后清理，强制终止时可能残留，需人工核对。不要仅凭准备成功推断在线表现。
