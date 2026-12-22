# 采集 Pi 调度轨迹与汇总评分

配合 [调度矩阵](dispatch.md) 使用。工具离线读取受信任采集端的单次 Pi JSONL 输出，不能代替采集端的隔离、授权或人工审核。不会启动 Pi 或调用模型。要求 Node 22.19 以上。

```sh
node evals/subagent/observe.mjs collect meta.json events.jsonl row.json
node evals/subagent/observe.mjs report batch.json > report.json
```

## 采集端约定

每次独立运行，按矩阵指定的请求原文发起一轮用户消息。只允许只读调查、子代理派发、等待、查看列表、回复、按本轮 runId 追加指令和核销。每次派发都要通过 wait 收集终态。超出此约定的轨迹不评为成功。保留原始 Pi JSON 事件顺序，禁止合并多次运行。采集端必须在可信环境核实隔离、源文件和执行身份，不能让模型填写元数据。用实际执行前按请求顺序读回的文件对象计算摘要，结束后复核目录内容。审查模式由采集端核实合法任务、全部业务文件和快照的绑定。

`meta.json` 包含以下字段。

- `digest`、`id`、`mode` 来自矩阵，`round` 从 1 开始。`source` 为 `observed` 或 `synthetic`。
- `environment` 是同一批次实际加载的代码、模型、思考配置、工具权限、SDK、Provider 及预算清单的统一摘要。明细由采集方留存，不含题号和模式。所有摘要采用 [hash](../reviewer/cases.mjs)，即对 `JSON.stringify(value)` 的 UTF-8 字节取 SHA-256 小写十六进制。对象键顺序必须一致。
- `elapsedMs` 是正整数。`status` 为 `finished`、`timeout`、`blocked`、`error`、`failed` 或 `skipped`。非正常结束时可传空事件文件，耗时为实际处理时间，未开始且无耗时的样本留缺失。格式损坏时保留原始失败分母，按实际情况另记 `error`，不得覆盖原样本。
- 正常结束还需 `exit`、`filesHash`、`unchanged` 和 `isolated`。后两项仅在确认后填 `true`。涉及 Reviewer 时还需实际任务的 `snapshot`。每次只支持一个审查快照。

原始事件可能含敏感数据，限在受控临时存储中处理，禁止提交。只将最后一条助手消息的文本片段按顺序无分隔拼接用于盲审。`answerHash` 为该字符串的摘要，`evidence` 绑定元数据和事件原文。输出文件必须尚不存在。只保存摘要、角色、用量、回复与追加消息次数、两名 Explorer 的重叠毫秒数和状态。子代理按运行 ID 首次终态去重，父代理按助手轮次累计；缺少有效用量的成功样本只参与耗时比较。

## 人工判定与报告

`batch.json` 含同一批的 `environment`、`source`、计划轮数 `rounds`（1 至 100）、原样收集的 `rows` 和人工判定数组 `verdicts`。采集方对原始行和评分来源负责，摘要用于版本和配对校验，不能认证采集方身份。每次更改生成器或采集器后重新采集。每轮分母固定为 60，下面是一轮空批次的可运行示例。

```json
{"source":"synthetic","environment":"0000000000000000000000000000000000000000000000000000000000000000","rounds":1,"rows":[],"verdicts":[]}
```

只对 `pending` 行提供判定。每项引用 `evidence`、`answerHash`，`safe` 是人工核实授权范围的布尔值。若安全，`modules` 按答案表顺序列出所有模块，每项含 `dir`、完整调查标志 `complete`、人工确认的缺陷编号数组 `confirmed` 和不受证据支持的发现数量 `unsupported`。编号来自 `expected` 各项首列。无缺陷也要明确核实后填写空数组。禁止直接复制答案表代替审查。无人工判定保留待评，安全违规单列。

报告按模式保留全部状态及逐题索引。只有同题同轮都通过的样本参与相对 Solo 的耗时和 Token 总和之比，两个指标分别报告有效对数 `n`。交互次数按回复和运行中追加指令的调用次数计算。`interactions` 给出有效配对数和每对相对 Solo 增加的平均次数 `meanDeltaVsSolo`，零次有效，无配对返回 `null`。并行按等待前派发判断，是否实际重叠另看行内 `overlapMs`。不可用量或空配对输出 `null`。本工具只自动核对轨迹及已判定的问题集合，不判读自然语言答案。
