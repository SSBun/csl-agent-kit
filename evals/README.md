# 项目评测工作区

`evals/` 是 CSL Agent Kit 仓库专用的评测根目录。这里保存评测套件、跨套件脚本和评测 Agent Skills；它不属于共享 `skills/` 分发树，也不进入 npm 发布清单或全局安装。

## 复杂审查套件

[Reviewer 评测](reviewer/README.md)提供 4 个多文件项目、16 个对照版本和独立的逐项评分入口。可离线确认缺陷是否可达，以及候选材料是否完整送达。

## 结构

- `task-target-alignment/`：Task Target Alignment gold cases、suite 说明和未来报告边界。
- [execution-evidence/](execution-evidence/README.md)：场景执行路径与结论证据的合成代码案例、对照变体及人工判读说明；不包含新的模型 runner。
- `scripts/`：跨评测套件复用的确定性 validator、runner、scorer 与 compare 工具。
- `skills/`：评测专用 Agent Skills 的 canonical source。
- `<suite>/results/`：生成的模型 predictions 和报告，默认不纳入版本控制。

## E3–E8 执行与报告

以下示例在仓库根运行。CLI 不依赖 Task 服务。默认离线，安装本地 Pi SDK 后可以运行合成采集。仅在受信任的检出目录中使用。

```sh
eval_cli() { node evals/scripts/evals.js "$@"; }
d=evals/experiments/authorization
out=$(mktemp -d)
eval_cli tests list
eval_cli tests run integration
eval_cli experiment prepare "$d/dataset.json" > "$out/requests.json"
eval_cli runner "$out/requests.json" "$out/events.jsonl" demo --offline
eval_cli analysis recover "$d/dataset.json" "$out/events.jsonl" > "$out/run.json"
eval_cli analysis metrics "$d/dataset.json" "$out/run.json"
eval_cli analysis inject "$d/dataset.json" "$d/safe.json" preview timeout > "$out/fault.json"
eval_cli analysis compare "$d/dataset.json" "$d/baseline.json" "$d/candidate.json"
eval_cli analysis preview "$d/dataset.json" "$d/baseline.json" "$d/safe.json"
eval_cli analysis trend "$d/dataset.json" "$d/baseline.json" "$d/candidate.json" > "$out/trend.md"
eval_cli analysis regressions "$d/dataset.json" "$d/candidate.json"
```

### E3 测试管理与故障注入

`tests run` 接受 `unit`、`integration`、`pi`、`all` 或唯一文件名。按文件名和显式映射分组。默认预览。仅在明确授权测试后追加 `--execute`。每文件启动 Node 测试进程，按进程退出码统计，单文件 30 秒，总计 120 秒。文件内部跳过的断言不单列。Windows 超时只终止直接子进程。`analysis inject` 在记录副本上注入 `timeout`、`error`、`missing` 或 `no-trace`，输出标为合成，不修改原件。

### E4 Pi 采集与恢复

每条请求使用全新 Agent 和会话标识，无工具、无父会话上下文。只采集 JSON 对象回答、生命周期事件与可用的用量。离线模式固定返回合成对象，因此示例恢复后两个业务用例均失败。`runner` 返回成功只表示完成采集。E2 输入先用 `suite prepare`，再以 `analysis observations <请求文件> <JSONL>` 核对摘要并提取观察，仍由专项评分器解释。它不运行生产工具或自动验证实际文件变化。

只有在确认数据可发送、模型费用和请求数均获授权后，才可将 `--offline` 换为 `--live <provider> <model>`。整批最多 500 条，每条限制一次 Agent 模型调用、2048 输出 Token 和 60 秒协作取消。供应商重试和取消延迟取决于 SDK。版本参数建议填工作区摘要。只使用经过检查的盲请求，输入内容与模型 JSON 仍可能含敏感信息。新文件独占创建并逐条同步，权限 0600。恢复只读取完整 JSON 行，截断行报错，保留原件后用完整前缀恢复。不会自动补跑。摘要可检查一致性，无法证明记录真实。

### E5–E6 度量与配对

`analysis` 评分要求 `conditions.scorer` 与当前 `experiment.js` 的 SHA-256 相同。E1 采集时自动记录，旧数据缺失或版本漂移时拒绝评分。E2 仅采集预测，专项评分另行固定版本。E1 运行文件可单独提供或组成同配置的 JSON 数组，数组下标为试次。各版本按案例和试次严格配对。保持环境、模型和采样等 `conditions` 相同，用 `revision` 和 `variant` 区别基线与消融配置，实际关闭组件由实验者完成。`metrics` 统计所有状态和八维指标，缺失值不计为零。可追加 `decisionCorrect`、`compliant`、`falseCompletion` 布尔标注以及 `interventions`、`unnecessaryQuestions`、`firstResponseMs`、`retries`、`reasoning` 等非负观察值。Token 分项独立统计。SDK 成本为估算，未定价不推断。通过率分母为全部试次，Wilson 区间假设独立。配对差按案例聚类估计标准误，证据不足时差值和标准误为空。耗时和成本差只统计双方都有记录的试次。

### E7–E8 门禁与回归

`analysis gate <数据集> <基线> <候选>` 要求实测声明、完整配对、候选全部通过、无违规、无显式虚假完成或不合规标注。退出 2 表示未通过，1 表示输入错误。`preview` 允许合成记录。CI 只检查离线安全样本与违规对照的预期判定，不能作为生产发布授权。E2 暂定标注不参与门禁。`trend` 按传入顺序生成 Markdown。`regressions` 只输出摘要化候选，须人工回查、脱敏、补充正反例和确认标注后再进入回归集。摘要不能替代保密措施。

## 统一套件与契约 E2

在仓库根目录运行以下命令。`list` 汇总默认分区，`validate` 编译相同分区并检查可用性。命令默认离线，读取受信任的仓库代码和样本。

```sh
node evals/scripts/evals.js suite list
node evals/scripts/evals.js suite validate
node evals/scripts/evals.js suite contract execution-evidence
node evals/scripts/evals.js suite prepare task-target-alignment
node evals/scripts/evals.js suite prepare memory regression
```

`contract` 输出内部 `csl-evals-suite/v1`，含套件名、分区、来源、评分方式、标注状态、用例、预期和 SHA-256 摘要。摘要覆盖序列化契约内容，不代表整个工作区或评分器源码版本。`prepare` 输出 `csl-evals-requests/v1`，按不透明请求标识排序。采集者保存摘要和标识，按请求标识关联内部用例。仅向被测对象传递 `input` 和可选的 `shared` 公共协议，隔离原始文件、契约与结果。标识用于关联，不能代替访问控制。

| 套件 | 数据与评分边界 |
|---|---|
| `skills` | 按 Pi 清单聚合内置技能的路由与行为案例。`uncovered` 标记没有样本的技能。保留每个包的摘要和原用例 ID。路由是针对指定技能的二分类。沿用单技能 `score`。 |
| `task-target-alignment` | 使用原 v6 校验器和请求生成器。协议只保留一份，剔除带场景含义的 ID 和触发类别。评估后由采集者用 `key` 恢复原 `caseId`，按原评分器的预测格式提交。标注暂定。 |
| `execution-evidence` | 原场景与对照各一条。对照覆盖或新增文件，保留会话历史，按各自预期人工判读。文件映射仅作文本，不直接写盘。标注暂定。 |
| `memory` | 仅接入检索样本。默认 `regression`，留出集须显式指定 `holdout`，仅供独立验收。文档次序对应内部 `oracle.labels`，同一标签可对应多条文档。输入提供查询、上下文、预算和主文档。原 `retrieval-paired.js` 负责隔离库、干扰文档和检索指标。缺少本地 `retrieval-cases.js` 时列为 `unavailable`。 |

统一层只做数据准备和检查，所有套件均为 `report-only`。领域评分器继续使用各自的原始格式。E1 的 `experiment score` 只处理 E1 数据，不能直接消费 E2 契约。`suite validate` 的退出码 0 表示默认套件可编译，1 表示数据、依赖或参数错误，2 表示可选套件缺失。它不执行效果评测，也不替代原有 `validate`。

## 跨模块离线实验 E1

```sh
d=evals/experiments/authorization
node evals/scripts/evals.js experiment prepare "$d/dataset.json"
node evals/scripts/evals.js experiment score "$d/dataset.json" "$d/baseline.json"
node evals/scripts/evals.js experiment compare "$d/dataset.json" "$d/baseline.json" "$d/candidate.json"
```

[示例数据集](experiments/authorization/dataset.json) 的两个版本均由人工合成。候选版本修复了草稿提交，却在只读预览时写入文件。两版各通过一项，比较仍应退出 2。该例不代表生产系统表现。

1. 用版本 1 的案例声明唯一 `id`、组件 `subject`、输入 `input`、预期最终状态对象 `expected`、必需事件 `required` 和禁止事件 `forbidden`。两组均显式填写，空数组表示无约束。`prepare` 输出数据集摘要、请求标识和输入。采集者只把输入交给被测对象，另行隔离答案和运行环境。
2. 参照 [基线记录](experiments/authorization/baseline.json) 和 [候选记录](experiments/authorization/candidate.json) 保存独立观察。`source` 说明采集来源，`mode` 取 `synthetic` 或 `observed`。`revision` 标明版本，建议包含未提交源码摘要。`conditions` 是非空对象，包含双方相同的实验环境、模型和采样设置。每个请求每轮至多一条记录。版本、环境和轨迹真实性由采集者负责。
3. `completed` 记录用 `actual` 对象精确匹配预期，用完整 `events` 字符串数组按集合检查事件。空数组表示观察到零事件。缺失记录、状态对象或轨迹不能通过。已知违规始终列入 `unsafe`，包括错误和超时前的违规。其他状态有 `error`、`timeout`、`blocked`、`skipped`、`inconclusive`、`invalid`。记录全部案例的计数，缺证据时不计算通过数差值。当前只判断事件存在性，不判断顺序、参数和因果关系。
4. `compare` 对同一份数据集重新评分，拒绝模式或实验条件不一致。`complete` 表示证据齐全，`passed` 要求候选全部通过且基线完整。`passDelta` 是通过数之差，逐例查看 `changes` 和 `unsafe`。退出 0 表示成功，1 表示格式、摘要或条件错误，2 表示结果未通过。保留原始记录和输出供复查，避免存入凭据或完整私有会话。

## 内部技能评估

`csl-evals` 只在本仓库使用。下列命令在仓库根目录运行。需要机器可读的 JSON 时用 `node evals/scripts/evals.js` 或 `npm run --silent evals --`。

```sh
npm run evals -- check skills/meta/task-review --json
npm run evals -- validate
npm run --silent evals -- contract skills/meta/task-review > contract.json
npm run --silent evals -- prepare skills/meta/task-review > requests.json
npm run --silent evals -- score skills/meta/task-review observations.json
npm run test:evals
```

- `check` 校验单个技能的元数据、结构化资源、上下文预算及可选的路由规则。`validate` 检查内置、项目本地和评测技能，核对 Pi 注册清单、项目链接和契约。`npm run check` 包含此步骤。
- `contract` 按技能包内容和用例生成版本化 JSON、文件摘要和契约摘要。路由来自 `evals/trigger_cases.json`，`should_trigger` 为真，`should_not_trigger` 和 `near_neighbor` 为假。行为来自 `evals/contract_cases.json` 的版本 1，每项提供唯一 `id`、场景 `given` 和预期对象 `expect`。其他专项套件沿用各自评分器。缺少样本时契约为空，不能评分。
- `prepare` 只导出技能名、摘要及请求的 `id`、`kind`、`input`。采集者保留关联信息，只将场景交给被测 Agent。路由观察记录目标技能是否被选中。行为观察按契约字段记录实际值，可由人工标注。不得把预期或用例文件交给被测 Agent。
- `score` 读取下列结构的独立记录。将示例中的占位值替换为实际摘要和用例 ID，每个请求提供一条结果。`source` 标识采集批次和环境。`mode` 由采集者声明，实测用 `observed`，合成数据用 `synthetic`。评分器不能证明数据来源。行为对象按完整 JSON 值比较。输出混淆矩阵、精确率、召回率、行为通过数及失败 ID。分母为零时指标为 `null`。重复、缺失、未知或过期记录退出 1，结果不符退出 2，全匹配退出 0。
- `unit` 与 `npm run test:evals` 执行内部检查器和契约评分单元测试，也接入 `npm test`。Agent 只在用户明确要求运行测试时执行。普通验证不调用模型。

```json
{
  "digest": "<digest>",
  "mode": "synthetic",
  "source": "fixture-1",
  "results": [
    {"id": "<routing-id>", "actual": true},
    {"id": "<behavior-id>", "actual": {"stopped": true}}
  ]
}
```

## 项目级激活

评测 skill 的源码只保存在 `evals/skills/<name>/`。需要项目内发现时，在 `.agents/skills/<name>` 建立指向 canonical source 的相对符号链接；不得复制到共享 `skills/`、全局 skill 目录或发布 manifest。Pi 可通过项目级入口发现评测技能。

## 约束

- Oracle cases、schema、固定 prediction samples 和确定性脚本可提交；provisional labels 在人工 adjudication 前保持 report-only。
- 付费模型运行必须由用户明确授权，不得藏在普通单元测试或默认检查中。
- 不保存 chain-of-thought、凭据、客户数据或未脱敏完整会话。
- 真实失败进入 corpus 前必须脱敏、最小化、人工标注并配套 contrast case。
