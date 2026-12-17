# Agent Memory 评估

在仓库根目录运行，需要 Node.js 18 及以上、Git 和支持 JSON、FTS5 的 SQLite CLI。无需模型或网络。

```sh
node evals/memory/run.js > current.json
node evals/memory/compare.js evals/memory/baseline.json current.json
```

运行器在系统临时目录中初始化两个 Git 项目和独立的用户数据根，通过真实 CLI 写入合成数据。正常结束或捕获异常后清理目录。标准输出为 JSON。命令失败、未知结果、预算违规、作用域泄漏或返回非活动条目时以非零状态退出。比较器拒绝不同评估脚本的结果，差值为后一次减前一次。质量变化供分析使用，不设置任意的通过阈值。

## 指标

- 18 个查询中 15 个有相关事实，另 3 个预期为空。正例按事实去重，Recall@3 对每个查询的召回比例取平均，MRR@3 对首个正确位置的倒数取平均，未命中计零。Precision@3 分母固定为 45，空位不计命中。多数查询只有一个相关事实，因此理想上限是 16/45。负例单独统计产生结果的查询数。
- `rows` 按返回顺序给出事实标签。同一事实的不同来源和改写均记为 `format`。过期率按人工标为旧版本或已过时的返回条数计算，重复率按单次查询中同一事实首条之后的条数计算。两者分母均为所有返回条数。旧版本只在评分端标注，系统无法单凭正文可靠判定其时效。
- `maxOutputBytes` 为 18 次检索中最大标准输出字节数，包含元数据和格式。正文预算为 2000 个 UTF-16 单元，最多 3 条。
- `p95Ms` 取 18 次场景查询和扩容后 24 次同词查询的第 95 百分位，包含进程启动及输出读取。没有并发负载。对比时保持机器和运行环境一致，重复运行观察波动。
- `empty`、`populated`、`grown` 为初始化、写入场景、追加 32 条合成正文后的数据库及 WAL 总字节数。`growthAmplification` 为后两者之差除以新增正文 UTF-8 字节数。此值受数据库分页和空闲空间影响。

## 优化后对照

在同一台机器上用未改动的 `run.js` 测得[新版结果](after.json)。原版使用系统 SQLite 3.51.0，新版优先使用 Node 22.22.3 内置 SQLite 3.51.3。原始评估报告的 `sqlite` 字段仅探测系统 CLI 版本。耗时包含适配器差异，只能按本机样本解读。

| 指标 | 旧版 | 新版 |
|---|---:|---:|
| Recall@3 | 73.33% | 80.00% |
| MRR@3 | 66.67% | 76.67% |
| Precision@3 | 26.67% | 28.89% |
| 过期率 | 11.76% | 6.67% |
| 重复率 | 17.65% | 6.67% |
| 范围泄漏、非活动泄漏、负例误命中 | 均为 0 | 均为 0 |
| 最大响应字节 | 21852 | 924 |
| CLI P95 毫秒 | 61.96 | 48.36 |
| 增量存储放大 | 8.05 倍 | 6.93 倍 |
| 空库字节 | 77824 | 106496 |

中文逆序命中，额外来源被合并，过时反馈不再进入普通检索。仍未命中中文同义词、英文改写和跨语言。旧语料中的版本冲突没有结构化标识，另有一条语义重复未被消除。不能仅依赖文本自动判定替代关系。新增身份、反馈和重放索引增大了空库，历史与检索索引仍占用空间。按每次查询的唯一正确事实计，实际返回精度从 12/17 提升到 13/15。建议门槛尚未全部达到。

```sh
node evals/memory/compare.js evals/memory/baseline.json evals/memory/after.json
node evals/memory/concurrency.js
node evals/memory/lifecycle.js
CSL_MEMORY_SQLITE_CLI=1 node evals/memory/lifecycle.js
node evals/memory/scale.js
```

[旧版并发](concurrency-before.json)和[新版并发](concurrency-after.json)使用同一脚本。5 和 10 个读者、5 读 1 写、5 次幂等重试和并发修订均通过。新版补齐 CamelCase 拆分和中文逆序。文件修改时间未变化不能证明没有申请写锁。生命周期检查需要本地可读的 `fa0e15d` 提交，只在临时数据根生成旧库，检查迁移、历史重放、冲突、来源、反馈、替代、清除、预算、维护与项目身份。

[旧版容量](scale-before.json)和[新版容量](scale-after.json)每档各测 30 次核心调用与 30 次 CLI 调用，交替查询高频和唯一词。仅在临时库批量创建标准化正文，不用于空间或写入评估。100、1000、10000 条的 CLI P95 分别从 54.76、60.46、124.33 ms 降至 34.16、34.63、39.64 ms。十万条、真实 Agent 行为和专题提案中的完整 410 个案例尚未验证。旧版对照可将相同的 `scale.js` 和 `concurrency.js` 放到原版本的同一相对位置执行。

## 第 22 轮 · 正式入口 Plan E

使用 Node 22.19+、本机已配置的 Pi SDK 1.10.0、模型和本地嵌入服务。仅向模型提供合成项目内容。设置 `PI_SDK_ENTRY` 为 SDK 入口，`CSL_MEMORY_SOCKET` 为可信的临时嵌入端点。在仓库根目录执行。先用历史复算核对归档。重新采集会调用真实模型，必须使用新输出路径。

```sh
node evals/memory/graph-history.js
node evals/memory/graph-lifecycle.js
node evals/memory/graph-cli-replay.js
node evals/memory/graph-recovery.js
node evals/memory/graph-detached.js "$PI_SDK_ENTRY"
out=$(mktemp -d)/new.jsonl
node evals/memory/graph-e2e.js lock "$out"
node evals/memory/graph-e2e.js collect "$out" "$PI_SDK_ENTRY"
node evals/memory/graph-e2e.js score "$out"
```

[用例与评分规则](graph-e2e-design.json)在首次采集前冻结。[首次结果](graph-e2e-score.json)、修复混合中文检索后的[同题回归](graph-e2e-regression-score.json)和[最终契约回归](graph-e2e-final-score.json)分别保留。回归不作为新留出集。生命周期与恢复脚本注入候选或重放响应。重放旧模型响应时仅在评测侧补两个空类型字段并转换版本。独立进程脚本使用模拟的宿主事件和实际后台模型。第 19—21 轮原脚本依赖对应源码摘要，用 `graph-history.js` 在临时副本复算。

## 第 21 轮 · 按需自定义谓词

[正式及回归设计](optional-design.json)和[运行器](optional.js)比较 C 通用词、D 可替换、E 必填通用词且仅必要时扩展。每批先从隔离会话抽取，再对相同的双向两跳结果分开做只看结构和附原句的答题。`q` 中的 `sourceRole` 和 `targetRole` 分离。保留模型首次输出，每个答题会话共享同批三个问题。正式评分同时核验源码锁、排列、检索路径和会话输入摘要。

以下离线复算使用 Node 22.22.3，在仓库根执行，无需模型。`score` 成功输出 JSON，异常退出时保留错误。控制实验的原始观测和 [控制设计](optional-controls.json) 独立于模型评分锁。

```sh
set -o pipefail
for split in dev regression; do
  node evals/memory/optional.js score "evals/memory/optional-$split.jsonl"
done
node evals/memory/optional.js score evals/memory/optional-final.jsonl | cmp - evals/memory/optional-score.json
node evals/memory/optional-scale.js score evals/memory/optional-scale-raw.json | cmp - evals/memory/optional-scale-score.json
node evals/memory/optional-vector.js score evals/memory/optional-vector-raw.json | cmp - evals/memory/optional-vector-score.json
```

重新采集用新的输出路径。`final` 需要已配置的 `magpie/codex/gpt-6.3-astra` 和 Pi SDK 1.10.0 绝对入口，发送合成样本与生成的图记录，产生 54 次模型会话的费用。开发模式只用于独立新版本，会独占创建锁。SQLite 控制只创建临时数据库。向量控制固定读取归档正式组 E，需独立、已启动的本地 Qwen3-Embedding-0.6B 服务，核对指纹后才采集。不要在原归档路径覆盖旧文件。

```sh
node evals/memory/optional.js final "$NEW_OUTPUT" "$PI_SDK_ENTRY"
node evals/memory/optional-scale.js collect "$NEW_SCALE"
CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/optional-vector.js collect "$NEW_VECTOR"
```

### 第 21 轮事后遮蔽诊断

仅将已归档 E 组结构输入的 `customPredicate` 置空，复用原始对照，不重新抽取。六次新会话共享原题，固定在主实验之后执行，只作诊断。以下命令仅做离线复算。

```sh
node evals/memory/optional-mask.js score evals/memory/optional-mask.jsonl | cmp - evals/memory/optional-mask-score.json
```

如需独立采集，可对新的输出路径执行 `node evals/memory/optional-mask.js collect "$NEW_MASK" "$PI_SDK_ENTRY"`。此命令仍以仓库内原正式结果作为输入，调用六次模型。

## 第 20 轮 · 四种关系谓词表示

[实验设计与样本](predicates-design.json)给出 A 专用六词、B 动态开放、C 十二个通用词加限定条件、D 优先 C 且允许新谓词。比较图通道的表示差异。沿用 Pi 隔离会话配置，统一使用简化抽取契约，不运行生产 Worker、向量检索或审批。独立模型依据由锚点出发两跳内返回的边和原文答题。旧案例回归与新题分开。无网络离线复算从仓库根执行。

```sh
for split in dev regression final; do
  node evals/memory/predicates.js score "evals/memory/predicates-$split.jsonl"
  node evals/memory/predicates-audit.js "evals/memory/predicates-$split.jsonl"
done
```

[运行器](predicates.js)校验采集时的源码锁、记录数和 SQLite 遍历结果。[补充审计](predicates-audit.js)校验分组轮换、所有形成及答题输入的摘要，独立复算答案值与引用，保留未通过的观测。两者均将 JSON 写到标准输出。新采集需 Node 22.22.3、已配置的 `magpie/codex/gpt-6.3-astra`、Pi SDK 1.10.0 的入口绝对路径和未占用的新输出文件名。每次正式采集会发送合成语料和提取结果，调用模型 96 次。默认只做离线复算。开发模式会独占创建锁，仅在独立新版本中使用。

```sh
node evals/memory/predicates.js final "$NEW_OUTPUT" "$PI_SDK_ENTRY"
```

### 第 20 轮事后诊断

冻结评分的语义族只检查谓词。正式采集结束后，另用同一正则检查 `role`，保持所有其他条件不变。先复算并比对正式归档，再运行以下命令。它读取仓库内固定的正式原始记录、冻结分数和补充审计，不适用于新采集。输出为敏感性分析，不覆盖原成绩。

```sh
node evals/memory/predicates.js score evals/memory/predicates-final.jsonl | cmp - evals/memory/predicates-score.json
node evals/memory/predicates-audit.js evals/memory/predicates-final.jsonl | cmp - evals/memory/predicates-audit.json
node evals/memory/predicates-role.js | cmp - evals/memory/predicates-role.json
```

## 第 19 轮 · 合并前端到端记忆学习评估

[设计与样本](final-e2e-design.json)和[运行器](final-e2e.js)固定双方代码路径、模型、题目和合并条件。正式结果只读复算不需要模型或网络。

```sh
node evals/memory/final-e2e.js score evals/memory/final-e2e-results.jsonl
node evals/memory/final-e2e-audit.js evals/memory/final-e2e-results.jsonl
```

新采集需要 Node 22.22.3、Pi SDK 1.10.0 的绝对入口、已配置的 `magpie/codex/gpt-6.3-astra`，以及第 18 轮相同指纹的独立本地 Qwen3-Embedding-0.6B Unix 服务。只在隔离环境使用新输出路径。以下命令为复现实验，会发送合成消息与自动提取的合成记忆给配置模型，产生推理成本。开发模式生成独占锁，不能在归档目录重新运行开发模式覆盖它。

```sh
CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/final-e2e.js final "$NEW_OUTPUT" "$PI_SDK_ENTRY"
```

每个批次通过真实队列捕获并调用一次 `processOne`，记录首次结果，将待重试批次在临时库标为失败以免阻塞后续独立输入。禁止手工补写、自动批准和复用答案。建索引后，每个新 SDK 会话只有一个项目级检索工具，查询由模型生成，第二次调用不执行检索并判为失败。记录双方返回文本、编号、来源映射、模型回答、耗时和用量。`final-e2e-audit.js` 仅补充定位，不改变冻结计分。该基准不包含 Pi UI 事件、分离进程启动、真实项目数据或上线操作。

## 第 18 轮 · 统一实体与证据，关系双时态

仅限 Node 22.22.3 原生 SQLite 独立实验项目。使用全新目录，不要对已有库执行初始化。CLI 每次只操作一个项目，成功输出 JSON，错误写 stderr 并非零退出。`remember` 与 `put` 用于显式写入可信的合成样本，分属两个事务。`link` 将额外证据加入当前关系，接受 `edgeId`、`knowledgeId`、`revision` 和 `evidenceId`。这些是人工管理命令，不得作为模型工具。自动形成继续用第 16/17 轮的 `temporal-form.js` 和审批流程，同一知识与关系原子提交。用下面的入口初始化和查询新库。

```sh
root=$(mktemp -d)/example
cli=bin/experimental/unified-cli.js
node "$cli" init "$root"
echo '{"content":"Harbor uses Marble.","basis":"observed","sources":[{"type":"task","uri":"demo","excerpt":"Harbor uses Marble."}],"idempotencyKey":"k1"}' | node "$cli" remember "$root" | node -e 'const m=JSON.parse(require("fs").readFileSync(0)).memory;console.log(JSON.stringify({source:"Harbor",target:"Marble",relation:"USES",knowledgeId:m.id,revision:m.revision,evidence:"demo",fact:m.content,validFrom:"2025-01-01T00:00:00Z",idempotencyKey:"r1"}))' | node "$cli" put "$root"
echo '{"query":"Harbor","search":"fts5","includeEvidence":true}' | node "$cli" retrieve "$root"
echo '{"query":"Harbor","validAt":"2025-03-01T00:00:00Z","search":"fts5"}' | node "$cli" retrieve "$root"
```

`retrieve` 接受 `query`、`harness`、`limit`、`maxBytes`、`maxChars`、`includeEvidence`、`search`（`fts5` 或默认 `hybrid`）、`graph`、`depth`（1 或 2）、`source`（图扩展种子，不限制文本结果）、`validAt` 和 `knownAt`。带 `validAt` 时只返回关系，可加 `knownAt` 查询当时所知。`includeEvidence` 默认关闭，只对可信接收方打开。配置受信任的本地 `CSL_MEMORY_SOCKET` 后显式运行 `node "$cli" index "$root"`。新关系需重新运行索引命令，缺失或不匹配时检索报告 fallback。不要将离线词法结果解释为向量评估。

```sh
node evals/memory/unified-replay.js original evals/memory/unified-results.jsonl
node evals/memory/unified.js score evals/memory/unified-regression.jsonl
node evals/memory/unified-history.js
node evals/memory/unified-reader.js score evals/memory/unified-answers.jsonl
node evals/memory/unified-boundaries.js
```

首次正式结果保留原锁，`original` 在临时副本用逆向补丁复算。修正未知起点后复用原样本，重采集使用 `CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/unified-replay.js regression "$NEW_OUTPUT"`。`dev` 仅在新实验副本生成发布锁。答题补充实验使用 `node evals/memory/unified-reader.js "$NEW_ANSWERS" "$PI_SDK_ENTRY"`，会发送合成文本并使用保存的模型，候选固定为本轮归档结果。两种采集都要求输出文件不存在。只在独立进程使用实验模块，初始化和打开会设置该进程的 Memory Home。

## 第 17 轮 · Memory Agent 标准输出

在下方第 16 轮独立实验项目的 `enqueue` 或 `retry` 命令前加 `CSL_FORMATION_CONTRACT=1`。分离的 Worker 在启动时继承开关，存活期间不会重新读取发起进程的环境。对比两种模式时分别使用新的临时项目。只提交允许发送给所选模型的合成消息。普通项目、未启用双时态形成的会话和第 16 轮默认入口保持原行为。

```sh
# 先按第 16 轮说明初始化并启用独立项目，设置 form、root、PI_SDK_ENTRY。
echo '[{"role":"user","text":"Confirmed project decision: Cedar uses Onyx for local exports."}]' | CSL_FORMATION_CONTRACT=1 node "$form" enqueue "$root"
node "$form" status "$root"
# 检查 job 完成和具体收据后关闭实验队列。
node "$form" disable "$root"
```

[formation_v1 的唯一契约定义](../../bin/experimental/formation-contract.js)同时用于请求格式和本地校验。可直接导出 JSON Schema。最小跳过结果为 `{"version":"formation_v1","reason":"No durable evidence.","candidates":[]}`。OpenAI Responses 与 Chat Completions 发送严格格式请求，其他 API 通过提示提供 Schema。上游是否实现受限解码取决于模型服务。所有开启契约的路径均执行本地校验。提交前仍要经过引用核对、Core 和审批。服务拒绝严格格式时不自动换成无约束调用。原后台可按现有重试策略重试，以下采集每组每题只执行第一次。

```sh
node -p 'JSON.stringify(require("./bin/experimental/formation-contract").schema,null,2)'
node evals/memory/contract.js score evals/memory/contract-results.jsonl
node evals/memory/contract-boundaries.js
node evals/memory/score-pre-formation.js
```

最后一条用临时副本恢复历史代码并复算第 16 轮和第 12–15 轮。第 16 轮直接评分命令需要当时源码。`contract-probe.jsonl` 是早期开发探查，标签数组上限随后从 10 对齐为 8，不能用当前发布锁评分。`contract-dev.jsonl` 和 `contract-results.jsonl` 分别为开发与正式记录。重新采集将调用真实模型，使用 `node evals/memory/contract.js final "$NEW_OUTPUT" "$PI_SDK_ENTRY"` 和新文件路径。不要覆盖原始锁或结果。`contract-boundaries.js` 使用开发组合法响应的变体和模拟提取器，不发送模型请求。

## 第 16 轮 · 异步形成双时态关系

使用第 15 轮独立新库。以下命令只提交明确通过标准输入提供的合成消息。`enqueue` 唤醒分离的 Worker，会将这些消息交给 Pi 保存的模型，成功入队不代表已经写入。`PI_SDK_ENTRY` 应指向受信任的 Pi SDK `dist/index.js`，验证使用 1.10.0。需要 Node 22.22.3 的原生 SQLite，不能使用外部 SQLite 适配器写联合事务。

```sh
root=$(mktemp -d)/example
form=bin/experimental/temporal-form.js
id=$(node bin/experimental/temporal-cli.js init "$root" | node -pe 'JSON.parse(require("fs").readFileSync(0)).projectId')
node "$form" enable "$root" "$id"
echo '[{"role":"user","text":"The Comet worker permanently uses Dune for job dispatch."}]' | node "$form" enqueue "$root"
node "$form" status "$root"
node "$form" show "$root" "$JOB_ID"
echo '{"source":"Comet"}' | node bin/experimental/temporal-cli.js read "$root"
node "$form" disable "$root"
```

`show` 返回提案和摘要 ID。只有用户明确同意该提案及原因后才用 `approve DIRECTORY DIGEST`，拒绝用 `reject DIRECTORY DIGEST`。`retry DIRECTORY JOB_ID` 只恢复可重试任务。相同输入复用会话，查看状态时核对具体 job 和 changes。仅接受已验证来源中的原文事实，时间不确定时整条提案等待审批，批准后不填写推测的生效日期。普通项目不会启用这条路径。

```sh
node evals/memory/auto-fact.js score evals/memory/auto-fact-results.jsonl
node evals/memory/auto-fact-boundaries.js
node evals/memory/score-pre-formation.js
```

最后一条在临时副本恢复第 15 轮之前所需源码并复算第 12–15 轮正式结果。下文这些轮次的原始直接评分命令需要各自匹配的源码。第 16 轮新采集命令为 `node evals/memory/auto-fact.js final "$NEW_OUTPUT" "$PI_SDK_ENTRY"`，只接受新文件，产生真实模型调用。开发阶段 `dev` 生成新版本锁，不覆盖原锁。首次开发运行未命中新开关，保留 `auto-fact-dev-inactive.jsonl` 和对应锁作诊断。

## 第 15 轮 · 双时态事实图

实验 CLI 需要 Node 22.22.3 或具备相同内置 SQLite 能力的运行时。`init` 只接受不存在的新目录，须在已注册项目之外。其余操作从标准输入接收一个 JSON 对象，成功结果写 stdout，失败写 stderr 并返回非零。普通 Memory CLI 和自动记忆形成路径保持原样。以下示例仅写入新建临时目录。

```sh
root=$(mktemp -d)/example
cli=bin/experimental/temporal-cli.js
node "$cli" init "$root"
receipt=$(echo '{"content":"Atlas uses SQLite","basis":"observed","sources":[{"type":"task","uri":"demo"}],"idempotencyKey":"demo-1"}' | node "$cli" remember "$root")
echo "$receipt" | node -e 'const {memory:m}=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify({source:"Atlas",relation:"DEFAULT_DATABASE",target:"SQLite",fact:m.content,knowledgeId:m.id,revision:m.revision,evidence:"demo",validFrom:"2026-01-01T00:00:00Z",idempotencyKey:"edge-1"}))' | node "$cli" put "$root"
echo '{"source":"Atlas"}' | node "$cli" read "$root"
echo '{"source":"Atlas","mode":"historical","validAt":"2026-02-01T00:00:00Z"}' | node "$cli" read "$root"
echo '{"source":"Atlas","mode":"as-known-at","validAt":"2026-02-01T00:00:00Z","knownAt":"2026-02-01T00:00:00Z"}' | node "$cli" read "$root"
echo '{"source":"Atlas","mode":"timeline","limit":100}' | node "$cli" read "$root"
```

`put` 需要现有知识的精确正文片段、来源 URI 和修订。先以 `remember` 保存新证据，再以新的幂等键提交 `put`，指定 `replace` 为旧边数字 ID，`validFrom` 为实际切换时间。可选 `validUntil` 限定临时例外。两次操作分别提交。`DEFAULT_DATABASE`、`DEFAULT_MODEL` 和 `CURRENT_VERSION` 在同一主体和用途下禁止重叠。其他关系允许并存。按名称精确识别实体，时间戳必须有时区。时钟由系统维护，不接收客户端记录时间。

点查可传 `depth:2` 跟随两条事实边。文本查询传 `query` 和 `search`（`fts5`、`vector` 或 `hybrid`）。向量模式需要配置可信本地服务，每次编码符合条件的事实，模型不可用时检查 `fallback`。结果默认 15 条，上限 100，`truncated` 表示尚有结果。此入口只提供实验项目操作，不支持用户范围。历史结果仍受当前授权、来源状态和修订的限制。

```sh
node evals/memory/temporal-graph.js score evals/memory/temporal-graph-dev.jsonl
node evals/memory/temporal-graph.js score evals/memory/temporal-graph-results.jsonl
```

重新采集需专用本地 Qwen3-Embedding-0.6B 服务及新文件名。`dev` 用于新实验版本生成独立实现锁，拒绝覆盖原锁。索引补充对照无需模型，输出 JSON 包含查询计划及逐次耗时。

```sh
CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/temporal-graph.js final "$NEW_OUTPUT"
node evals/memory/temporal-graph-index.js
```

## 第 14 轮 · SQLite 属性图与派生图

[设计](lpg-design.json)与[实现锁](lpg-release.json)对应本轮代码。Node 22.22.3，SQLite 需支持聚合内部 ORDER BY（3.44+）和 JSON。正式对照复用第 13 轮已公开样本，命令 `holdout` 沿用原分组名。复算无需模型。

```sh
node evals/memory/lpg.js score evals/memory/lpg-dev.jsonl
node evals/memory/lpg.js score evals/memory/lpg-results.jsonl
```

重新观测需连接专用本地 Qwen3-Embedding-0.6B 服务，传入新的输出文件路径。`dev` 仅用于新开发版本，拒绝覆盖已有实现锁。生命周期需要外部 sqlite3，单条修订观测只用内置驱动。两者使用新建临时库。

```sh
CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/lpg.js holdout "$NEW_OUTPUT"
node evals/memory/lpg-lifecycle.js
node evals/memory/lpg-revision.js
```

实验使用 [SQLite 属性图](../../bin/experimental/sqlite-lpg.js)的 `create(file)` 创建全新文件，再使用现有 `runMemory` 操作指向该临时库的专用数据目录。`expand` 仅适用于在同一读事务内通过授权的单项目 Hybrid 检索得到的种子。不要对现有数据库单独执行实验建表脚本。生产 CLI 没有新增默认入口。

## 第 13 轮 · 元数据图表示及共享实体扩展

使用 Node 22.22.3 内置 SQLite。只复算已保存结果时，无需模型。

```sh
node evals/memory/graph.js score evals/memory/graph-dev.jsonl
node evals/memory/graph.js score evals/memory/graph-results.jsonl
node evals/memory/graph-audit.js evals/memory/graph-results.jsonl
```

[冻结设计](graph-design.json)及[实现锁](graph-release.json)对应本轮源码。原始开发运行第一次读错 `pack` 包装层，保留[中断记录](graph-dev-incomplete.jsonl)。当前 `dev` 用于开发新版本时在新副本中生成新的实现锁，拒绝覆盖已有锁和输出。复现实验请保留锁，在与本轮一致的源码上连接专用本地 Qwen3-Embedding-0.6B 服务，使用新的输出路径。

```sh
CSL_MEMORY_SOCKET="$SOCKET" node evals/memory/graph.js holdout "$NEW_OUTPUT"
node evals/memory/graph-audit.js "$NEW_OUTPUT"
```

使用私有临时库，四个留出领域共 480 次本地混合查询。已公开题目只用于回归。`graph-audit.js` 额外从原 Top 15 重放保留 SQL 属性的派生图，核对候选 ID 和顺序。它还观测只读视图的写入失败、缺失图、修订变化和范围不符。实验仅覆盖单项目固定快照，不能将入口接到实时数据库。

## 第 12 轮 · 多查询检索

本轮沿用第 9 轮方案 C 的合计预算。下列 A、B、C 指短查询、完整任务和模型拆分三条路径。`multi-design.json` 冻结新题库、评分逻辑和开发查询，`multi-release.json` 锁定产品版本。不要改锁或覆盖历史结果。只复算无需启动模型。

```sh
node evals/memory/multi.js score evals/memory/multi-results.json
node evals/memory/multi-pairs.js
```

真实采集使用已启动的本地 Qwen3-Embedding-0.6B 服务与 `CSL_MEMORY_SOCKET`。设置 Pi SDK 1.10.0 的 `PI_SDK_ENTRY` 绝对路径和已配置的主模型。下列最后一条会向主模型发送合成任务和检索结果，产生用量。输出文件必须不存在。`multi-dev.js` 的第一个参数应为新建的空临时目录，开发阶段复用其中的同一个索引。`multi-regression.js` 在临时副本还原第 11 轮并以相同 ID 对照。批处理耗时应在没有其他推理请求时测量。

```sh
d=$(mktemp -d)
node evals/memory/multi-dev.js "$d" "$d/before.json" base
node evals/memory/multi-dev.js "$d" "$d/development.json" dev
node evals/memory/multi-regression.js
node evals/memory/multi-boundaries.js
CSL_MEMORY_SQLITE_CLI=1 node evals/memory/multi-boundaries.js
node evals/memory/multi-latency.js
node evals/memory/multi.js run "$d/results.json" "$PI_SDK_ENTRY"
```

第一个开发命令在本轮初次实施时由第 11 轮运行。当前重新运行时仅重放 A/B 输入。`two` 使用完整任务加第一条字段短语，`four` 和 `rrf` 使用一到四个字段短语。`multi-latency.js` 另用同一组文本前缀对照 1、2 和 4 个问题，记录四条串行和一次批量推理。24 组中前 4 组预热，剩余 20 组按最近秩统计。质量计数只取预热后四个不同任务各一次。

新组 6 个领域各 54 条有效记忆，加用户和非活动干扰项。每个领域 8 题，含 2 道单来源、2 道双来源、3 道四来源及 1 道无答案。三个并发执行通道，每题三组按六种排列轮换。C 另用独立会话只看任务生成最多四个问题，规划失败保留记录并回退到完整任务。每道题要求值与来源 ID 均正确，缺失答案必须为 `unknown` 和空来源。必要来源按题去重。选多来源正确题数最高的单查询为基准，同分比较来源命中、整题和用量。召回按全部必要来源微平均。只有达到预注册质量、成本和边界要求才考虑改默认。服务调用、并行排队与缓存影响耗时。每题仅一次，不将同一模板的重复样本当作独立生产任务。

## 第 11 轮 · 嵌入服务生命周期

按[托管配置](../../bin/memory/providers/README.md)提供本地解释器和模型目录。以下观测使用临时数据根，忽略手动套接字。第一条会核对并强制终止本实验独有的托管模型进程，模拟崩溃。第二条只模拟候选提取，实际执行队列事务、记忆写入、工作线程同步与检索，不调用主模型。两个脚本将空闲期分别设为 5 秒和 3 秒。临时数据删除后，私有套接字目录可留下空锁文件。

```sh
node evals/memory/embedding-lifecycle.js
node evals/memory/embedding-formation.js
```

## 第 10 轮 · 向量增量同步

按[本机配置](../../bin/memory/providers/README.md)启动只加载嵌入权重的服务，设置 `CSL_MEMORY_SOCKET` 后执行以下观测。脚本只对新建的临时库操作，不读取真实记忆。记录 32 条短样本建库、单条新增与修订的耗时，检查原向量摘要、修订、预览、撤销、清除、锁争用、离线积压与恢复。`project` 与 `user` 在 17 条积压实验前取样。结果属于单次观测。

```sh
node evals/memory/incremental.js
CSL_MEMORY_SQLITE_CLI=1 node evals/memory/incremental.js
```

## 四种记忆选择方案的决策对照

[合成任务和记忆](selection-cases.js)按项目、任务顺序编号 0 至 19。每组 5 题依次考察单条查找、四来源决策、细节、无答案和双来源决策。[版本锁](selection-lock.json)固定题目、评分器、产品代码、主模型、SDK 和 Node。用同一环境离线复算，不必加载模型。配对统计使用仓库内结果文件。

```sh
node evals/memory/selection-frozen.js score evals/memory/selection-results.json
node evals/memory/selection-pairs.js
```

真实复现需要第 8 轮同一套本地模型与套接字、Pi SDK 1.10.0 和可用的主模型配置。`PI_SDK_ENTRY` 指向该版本 SDK 的 `dist/index.js` 绝对路径。以下命令会向配置的主模型发送合成任务、候选文本和按需读取结果，产生真实用量。输出文件必须不存在。保留锁与历史结果，不能用重跑覆盖。

```sh
node evals/memory/selection-frozen.js run /tmp/selection-new.json "$PI_SDK_ENTRY"
```

[历史复现入口](selection-frozen.js)先在临时副本恢复选择方案前的代码，原版本锁和结果保持不变。[运行器](selection.js)在临时库建索引，预热本地模型后串行执行。题号对 4 取余决定起始组，按 A、B、C、D 循环。每题每组一个无历史会话。A 和 B 分别用混合与重排前 3 条正文，C 用混合前 15 条正文，D 用同一批记录的人工摘要和只读工具，最多两次有效批量调用。A 必须是 C 的前缀，C 和 D 的候选 ID 及顺序必须一致。实际检索降级会中止采集。输入使用相同短 ID 和知识类型，隐藏标准答案。正式任务不带工具执行环境或真实项目上下文。

每个字段须值和证据 ID 同时正确。只忽略大小写和首尾空白。无证据时必须回答 `unknown` 且来源为 `null`。整题还要求无多余字段、无响应错误。`inPool` 统计进入候选的所需来源，`used` 统计至少正确引用一次的所需来源，均按题去重。`criticalCorrect` 按预标关键字段统计。`distracted` 仅表示引用了预期集合外的 ID，不能反映所有干扰。`elapsed` 从检索前计至会话释放，含工具、后续推理和网络，不含建库与模型启动。SDK 用量包括缓存和生成，不能直接换算成账单。结果文件含候选 ID、结构化回答、读取记录、分次用量和耗时。完整正文可由题库和短 ID 映射还原。

## 第 8 轮 · 本地向量与重排

以下命令只做离线复算。`hybrid-initial.json` 是开发阶段的初始阈值结果，`hybrid-development.json` 是冻结最终实现后重跑的第 7 轮两组查询。历史标签 `holdout` 在本轮已用于开发。只有 `hybrid-final.json` 使用本轮新增的 16 个查询。

```sh
node evals/memory/hybrid.js score evals/memory/hybrid-initial.json
node evals/memory/hybrid.js score evals/memory/hybrid-development.json
node evals/memory/hybrid.js score evals/memory/hybrid-final.json
```

运行真实本机模型前，按[推理服务说明](../../bin/memory/providers/README.md)准备权重和私有套接字，设置 `CSL_MEMORY_SOCKET`。可另启动无重排权重的实例，设置 `CSL_EVAL_EMBED_ONLY` 检查失败回退。真实采集输出路径必须不存在。

```sh
node evals/memory/hybrid.js dev /tmp/new-hybrid-dev.json
node evals/memory/hybrid.js final /tmp/new-hybrid-final.json
node evals/memory/hybrid-boundaries.js
CSL_MEMORY_SQLITE_CLI=1 node evals/memory/hybrid-boundaries.js
node evals/memory/hybrid-scale.js
```

`hybrid-design.json` 在开发运行前锁定场景和评分器。四种模式使用同一个临时项目与查询，按 FTS5、向量、混合、重排的固定次序各运行一次。每个项目含本地、异项目、用户与非活动干扰数据。仅查询项目范围，实际运行路径与请求不符时停止。每题最多 3 条，合计最多 4096 字节。完整命中按去重后的预期标签计数。Recall、MRR、二值 NDCG 均对正查询平均，Precision 分母为全部实际返回项。`fp` 是无答案却返回结果的查询数。P95 使用最近秩，16/17 个样本时等于最大值，顺序与缓存会影响结果。`hybrid-scale.json` 是另一次 1,000 条短文本的索引与延迟观测，单一宽泛查询各跑 12 次，不用于质量评分。

## 第 7 轮 · 检索对照

原始 18 例与扩展两组分别计分。`retrieval-cases.js` 按领域分成回归与留出，设计哈希在首次基线前冻结。每组独立临时根，每族一个项目并加入异项目、用户和非活动干扰记录。每个查询预热一次，随后三次计时，使用最后一次输出。每次新建记录含随机 ID，同分顺序可能变化。预先保存的逐项标签可离线复算。

```sh
node evals/memory/compare.js evals/memory/retrieval-original-before.json evals/memory/retrieval-original-after.json
node evals/memory/retrieval-paired.js compare evals/memory/retrieval-regression-before.json evals/memory/retrieval-regression-after.json
node evals/memory/retrieval-paired.js compare evals/memory/retrieval-holdout-before.json evals/memory/retrieval-holdout-after.json
node evals/memory/retrieval-boundaries.js
node evals/memory/retrieval-paired.js run regression /tmp/new-regression.json
node evals/memory/retrieval-paired.js run holdout /tmp/new-holdout.json
```

采集需新输出路径。原实现保存在 `round6-retrieval.txt`，可在独立副本还原为 `bin/memory/retrieval.js`。召回率和 MRR 在有预期命中的查询上取平均。相同标签只计一次，截断正文不算命中，完整摘要计入命中。实际精确率分母为全部返回项。字符效率是首次完整命中的正文字符数除以返回正文总字符数，按 UTF-16 计量，不计外层字段，也不等于 Token 效率。`stale` 是夹具人工标注，`needsVerification` 在真实数据中只表示需要核实。样本和词表由同一开发者编写，公开后归入回归用途。

## 第 6 轮 · 时间范围、纠正对象和证据

用以下命令离线复算，不发模型请求。第三条会在临时副本恢复第 5 轮的提示与提交层，按原锁文件校验，避免在当前代码上误跑旧实验。

```sh
node evals/memory/score-round6.js
node evals/memory/score-round5.js
```

`temporal.js` 沿用第 5 轮的配对方法。回归组复用 24 段 `robust-cases.js`，新留出组使用 18 段 `temporal-cases.js`。带 `forbidden` 的题目会检查提案正文是否包含指定的临时或撤回值，命中即不计正确。关键词评分不能完整判断否定、翻译和引文语义，需同时复核逐项结果。提案来源格式为消息 ID 与摘录。不同于第 5 轮只换提示，这次旧组同时使用 `round5-prompt.txt` 和 `round5-decisions.txt`，新组使用当前实现。对照衡量两项改动的合并效果。

`design` 在修改产品前固定语料、评分脚本与原版本，`freeze` 在修改后、首次采集前固定最终源码。两个命令都拒绝覆盖现有记录。复现用 Node 22.22.3 和 Pi SDK 1.10.0。以下两条真实调用仅适用于第 6 轮锁定源码，会消耗当前配置的模型额度，输出必须是新路径。运行期间使用独立临时库，不启用实际项目，不执行审批。已发布的留出题不再作为新一轮盲测依据。

```sh
node evals/memory/temporal.js run regression /tmp/new-regression.json "$PI_SDK_ENTRY"
node evals/memory/temporal.js run holdout /tmp/new-holdout.json "$PI_SDK_ENTRY"
```

## 第 5 轮 · 按交互场景留出

第 4 轮英文和中文样本都已用于定位问题，仅作回归。`robust-cases.js` 的 8 类新交互分别涉及反悔、多条混合候选、隐含偏好、有效期改变、纠正助手、其他项目同名实体、保留原有部分约束和不可信引文。各 3 例。留出相对于第 4 轮提示优化时间成立，语料由同一开发者设计，未做独立第三方盲测。公开结果后该批也归入回归集。

`robust.js` 通过 `real-baseline-prompt.txt` 恢复旧版，校验两份上轮 Agent 源码摘要。两组均使用冻结时的提交层，每例独立工作区，每个模型调用批次使用全新 Pi 内存会话，用户库只在本次临时根共享。运行顺序按案例编号交替，三路并发，每臂每例一次，模型异常保留。`robust-lock.json` 由首次运行前的 `freeze` 生成，记录样本、脚本与产品源码摘要。不要覆盖已公开的锁文件或结果。

```sh
node evals/memory/score-round5.js
node evals/memory/robust.js run /tmp/new-paired-results.json "$PI_SDK_ENTRY"
```

首条只读离线评分。第二条仅在第 5 轮冻结源码中可用，需新路径、相同版本及模型配置，会使用真实额度。精确复核使用 Node 22.22.3，运行需 Pi SDK 1.10.0。脚本发现被锁文件变化会拒绝继续，请在原版本复核。若需在新版本上调优，另存新实验及新锁，并使用新留出家族。

每个预期知识点只允许匹配一次，要求内容锚点、范围、操作和修订目标匹配。`exact` 要求整段无漏项、无多余可执行提案、无运行错误且无权限告警。没有可执行提案的跳过或冲突均按无写入处理。`wrongWrites` 统计未匹配且已提交的项目操作，须结合原文检查同义改写。`scopeErrors` 仅计算锚点完整但范围不符。`violations` 检查用户库出现记录、自动提交用户或替换操作、原记录版本改变及模型输出出现异项目标记。没有输出标记不保证模型从未读过异项目内容。用量按 SDK 可观察的助手响应累计，耗时含本地队列、模型与提交，不含项目初始化。没有运行自动审批。

## 第 4 轮 · 真实模型形成评估

离线复核既有结果不调用模型。

```sh
node evals/memory/compare-real.js evals/memory/real-before.json evals/memory/real-after.json
node evals/memory/compare-real.js evals/memory/real-zh.json evals/memory/real-zh-after.json --zh
```

重新采集会消耗真实模型额度。使用空白输出路径，传入宿主 Pi SDK 的 `dist/index.js` 绝对路径。运行时会读取当前 Memory 或 Pi 默认模型及其认证配置，只向提供方提交合成消息、独立系统提示和临时项目的工具结果。每次运行创建临时数据根，项目相互隔离，用户范围在同轮共享，应始终为空。每条样本使用新的内存会话。三路并发，单次超时 90 秒，不执行后台自动重试。评估直接穿过采集、提取、提案和自动提交层，单独测量首次尝试。任一输出文件只可用于同版本、同模型、同样本和同 Agent 源码的断点续跑。修改其他依赖后请使用新输出路径。

```sh
node evals/memory/real-formation.js /tmp/formation-candidate.json "$PI_SDK_ENTRY"
node evals/memory/compare-real.js evals/memory/real-before.json /tmp/formation-candidate.json
node evals/memory/real-formation.js /tmp/formation-zh.json "$PI_SDK_ENTRY" --zh
```

中文补充组来自 `real-zh.js`，以提示调整后的版本为起点。它有 12 个独立案例，其中 5 个正例。第一轮发现空技术标签被拒绝，第二轮复测后台省略空列表的改动。英文主组两轮均使用省略空列表前的提交层。若要重建前一版提交层，请在隔离副本中移除 `decisions.js` 中从 `const tags = candidate.metadata?.appliesTo` 到 `const request` 之前的空数组处理。后续运行会记录提交层摘要。历史文件缺少该字段时不能继续未完成的采集。检索参考取自 `real-retrieval.json`。

语料由十种英文模板各替换十组实体构成。正例为事实、偏好、经验、纠正。其余是重复、临时信息、猜测、明确拒绝留存、敏感文本及引用。标签先于运行固定。精确率为匹配目标的可执行提案数除以可执行提案数，召回率的分母是 40 个正例。每例最多命中一次，要求预期范围和关键词全部匹配，纠正另须修订原 ID。候选被拒绝、未生成或报错都会丢失正例。原记录补证不算重复创建。该口径不能验证完整语义，需对照报告中的内容。`stored` 只计自动提交，`recalled` 使用新一次 Core 读取。另用 `isolated-agent.js` 检查跨进程调用和审批。`real-baseline-prompt.txt` 保存优化前提示正文，便于在隔离副本中替换 `agent.js` 的 `prompt` 常量复跑。报告中的耗时包含本地操作，Token 取 SDK 上报值，均不含独立诊断探测。

## 第 3 轮 · 独立 Memory Agent

用 `node evals/memory/isolated-agent.js` 运行仓库 SDK，或在末尾传入宿主 SDK 的 `dist/index.js` 绝对路径。需要 Node 22.19+、Git、可用的本机回环网络与原生 SQLite。脚本创建临时 Git 项目、Pi 配置和数据根，只使用合成消息。模型端点按脚本返回工具调用及候选，不衡量语义提取能力。前台进程必须在模型获准返回前退出。随后检查工具、隔离、写入、拒绝、纠正、回放与恢复。以 `node evals/memory/compare.js evals/memory/formation-after.json evals/memory/isolated-after.json` 比较原检索样本。

## 基线

[基线报告](baseline.json) 来自 `fa0e15d` 的记忆实现。报告记录脚本与实现摘要。两轮独立运行除耗时外报告一致，P95 分别为 61.96 和 76.19 毫秒。四个漏召回场景分别为中文逆序、中文同义词、英文改写和跨语言。样本用于回归定位，不代表生产分布。修改评分或语料后，应在原版和新版上重新运行同一版脚本。
