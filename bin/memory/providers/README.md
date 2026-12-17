# Memory 派生索引接口 v1

包入口为 `@ssbun/csl-agent-kit/bin/memory/providers`，同时提供 [CommonJS 检查函数](index.js)、[类型声明](index.d.ts)和[调用示例](example.ts)。本地 CLI 默认请求混合检索，模型未就绪时回退 SQLite FTS5。向量通道使用[同步本地适配器](local.js)和[托管 llama.cpp 进程](llama-service.js)。该适配器支持全量重建、按范围增量同步和查询，独立于下文的异步 Provider 接口。

## 多查询兼容性

`queries` 推理操作在一次请求中接收最多四个独立问题，每项都使用与单查询一致的检索指令。每个范围的向量库只扫描一次，每条向量与所有查询分别计算余弦相似度。文档向量格式与模型指纹未改变，无需为本次接口升级重建已有索引。仍在运行的旧服务需重启才支持新操作。旧服务拒绝批量请求时读取回退到 FTS5。单查询继续使用原 `query` 操作。

## 默认本机服务

在支持原生 SQLite 的 Node 22.19+、Unix 套接字、curl 和可用预编译绑定的环境中，默认使用 `node-llama-cpp@3.22.4`，Apple Silicon 使用 Metal，其他支持的平台使用 CPU。npm 安装或首次进入 Pi 项目时后台下载 Qwen3-Embedding-0.6B Q8_0。分段保存在 Kit 用户目录 `memory/models/`，完整 SHA-256 通过后才发布。下载失败可在下次进入项目时续传。状态可用 `memory embedding status --json` 查看，`idle` 表示模型已安装但服务未运行。进程按需启动，默认空闲 300 秒后退出。默认后端不支持单独重排。

安装和使用前设置 `CSL_MEMORY_ENABLED=0` 可停用自动初始化、采集及向量推理。只关闭向量功能使用 `CSL_MEMORY_EMBEDDING=0`。项目学习开关独立控制后续采集。新项目自动建立项目索引，用户级索引仍需单独授权。旧模型索引不会自动覆盖，切换时执行 `memory reindex --scope project --json`。

## 可选 Python 托管服务

准备下节的 Python 环境和已下载的 Qwen3-Embedding-0.6B 本地目录。在启动 Pi 或 CLI 的环境中设置以下变量。只设置受信的绝对路径。无需先启动 Python 服务。

```sh
unset CSL_MEMORY_SOCKET
export CSL_MEMORY_PYTHON="$HOME/.cache/csl-memory-inference/bin/python"
export CSL_MEMORY_EMBEDDING_DIR="$EMBEDDING_DIR"
export CSL_MEMORY_IDLE_SECONDS=300
csl-agent-kit memory embedding status --json
```

`CSL_MEMORY_EMBEDDING_DIR` 启用托管模式。空闲秒数可省略，范围为 2 至 86400 的整数。未配置时仍可用 FTS5。首次有效推理才启动，包括已授权建库、补同步和具有索引的查询。冷启动同步等待约 45 秒以内，另计实际推理时间。后台形成的自动写入在队列事务提交后通过工作线程等待同步。第一次使用仍需明确选择范围建立索引。权重不自动下载，进程不自启登录项。只使用嵌入模型。需要重排时请使用下节的外部服务。

同一用户、Kit 数据根、安装路径、解释器、模型目录和空闲配置共享一个实例。`/tmp` 下的用户私有目录保存 Unix 套接字和选主锁，正常空闲退出会删除套接字，锁文件可保留。启动器在导入 PyTorch 前取得文件锁，服务进程继承锁。连接中断时最多重试一次。原路径替换权重时应先等旧实例退出，再重建索引。显式 `CSL_MEMORY_SOCKET` 永远优先，服务不可用时不会另起托管实例。

状态查询不触发模型加载或续期。`disabled` 表示未配置，`unavailable` 可能表示尚未启动、正在加载、已退出或无法连接。`unresponsive` 包括忙碌或不支持状态接口的旧服务。`ready` 表示状态接口可响应。`model` 为嵌入文件指纹，`rssBytes` 来自 `ps`，`mpsAllocatedBytes` 为 MPS 当前张量分配量。二者不可相加推算物理内存。状态查询不代表某个项目已建索引。

## 手动管理的本地向量服务

仓库根运行下面的命令。需要 Node 22.19+ 原生 SQLite、Unix 域套接字、支持 `--unix-socket` 的 curl 和 Python 3.12。示例使用已下载到本地的官方 `Qwen/Qwen3-Embedding-0.6B`、`Qwen/Qwen3-Reranker-0.6B` 的 safetensors 模型目录。模型权重不随 npm 包分发。推理只加载本地文件，不执行模型仓库代码。示例安装依赖会访问 Python 包源。

```sh
uv venv --python 3.12 ~/.cache/csl-memory-inference
uv pip install --python ~/.cache/csl-memory-inference/bin/python torch==2.9.1 transformers==4.57.3
export CSL_MEMORY_SOCKET="$HOME/.cache/csl-memory-inference/model.sock"
~/.cache/csl-memory-inference/bin/python bin/memory/providers/qwen_local.py \
  --embedding "$EMBEDDING_DIR" --reranker "$RERANKER_DIR" --socket "$CSL_MEMORY_SOCKET"
```

默认在支持 Apple Metal 的机器上用 MPS，其他机器用 CPU。可用 `--device cpu` 强制 CPU。省略 `--reranker` 可仅加载嵌入模型。在同一权限账户的另一终端设置相同的 `CSL_MEMORY_SOCKET` 绝对路径。只使用自己启动的受信服务和私有目录。服务不会自动启动，按 Ctrl+C 停止。异常退出可能留下套接字文件，确认进程已经停止后再清理。模型进程不写文本日志、不能监听 TCP，但同一系统账户下的进程并非严格隔离。

确认允许本机模型处理所选项目的全部活动正文与适用条件后，在已初始化的项目内运行以下示例。只索引项目时应关闭用户范围。若要包含用户记忆，先获得该范围的明确授权，再独立执行 `memory reindex --scope user --json`。

```sh
csl-agent-kit memory reindex --scope project --json
printf '%s\n' '{"query":"查找跨语言知识","includeUser":false,"search":"rerank"}' | csl-agent-kit memory retrieve --input-file - --json
```

`search` 或 `--search` 可取 `fts5`、`vector`、`hybrid`、`rerank`。默认 `hybrid` 在合计 10,000 个 UTF-16 正文单位和 40,960 个响应字节内返回最多 15 条正文，无需重排权重。预算不足时检查截断标记。显式 `fts5` 不连接模型。`hybrid` 按排名融合词法与向量候选。`rerank` 对更宽的候选池重新打分。实际路径见 `data.search`，降级时另有 `data.fallback`。模型不可达、无索引、模型摘要变化、当前可检索修订缺失、重排失败等情况退回 FTS5。检查配置，必要时重建对应范围。`vector` 也会降级，不要只看请求参数判断向量通道可用性。

派生库位于 Kit 用户目录的 `memory/vectors/`，按范围分别保存 ID、修订号、模型摘要和 1024 维 Float32 向量。全量重建使用临时文件和原子替换，失败时保留旧库。已有索引在成功写入、修订或实际遗忘之后自动同步。主库提交后，按范围对比活动记录与向量库中的 ID 和修订号。先删除过期修订和已退出活动集合的向量，再提交最多 16 条缺失记录给本机嵌入服务。已有索引也适用此行为，请仅配置有权处理对应范围的本机服务。普通 CLI 写入在没有索引时不会自动建库。反馈与有效期在查询时判断。

自动同步在调用进程内执行，等待范围锁最多 500 毫秒，自动推理请求超时 10 秒。锁文件位于 `memory/vector-locks/`，用于串行化同范围的全量发布与增量更新。索引失败不回滚主库。CLI 会在标准错误中提示待处理工作。读取不修复索引。离线、进程中断、并发争用或清除后需要确认派生数据时，可运行 `csl-agent-kit memory sync --scope project --json`；对已授权用户索引使用 `--scope user`。该命令分批处理全部差异。`updated` 是本次写入的向量数，`removed` 包含被替换的旧修订，`skipped` 表示本次清单中未写入的缺失项。并发修改时可再次执行。更换模型或索引损坏时需要全量重建。删除派生记录不保证介质级擦除。不要把派生库作为备份或共享给其他用户。主库的权限、有效期、反馈和宿主限制在查询时重新检查。索引按 active 状态建立，可能含当前查询不允许返回的过期或已反馈记录。

每次同步调用使用 curl 子进程，查询和重排各有 10 秒上限，重建每批 16 条、每批 120 秒。长正文按模型输入限制截断，向量限 1024 tokens，重排合计限 1536 tokens。CPU、跨平台、不同版本和更大语料的性能需另测。

## 异步扩展契约

```js
const { assertProvider } = require('@ssbun/csl-agent-kit/bin/memory/providers');
function checkAdapters({ vector, graph }) {
  if (vector != null) assertProvider('vector', vector);
  if (graph != null) assertProvider('graph', graph);
}
```

只向检查函数传入已受信任的适配器。它同步调用 `capabilities()` 核对版本、方法、正整数限制和类型专属能力，无法证明后端实际履行隔离或取消语义。调用方无需配置两个适配器。缺失时跳过对应候选来源，保留本地检索。

## 请求和返回

每次调用限定一个 `scope`，用户范围为 `{kind:'user'}`，项目范围为 `{kind:'project',projectId:'prj_…'}`。`indexVersion` 标识派生索引代次，与权威记忆的正整数 `revision` 分开。`timeoutMs` 为正整数毫秒，`signal` 可传 AbortSignal。写操作使用 `idempotencyKey`，同范围同代次重试必须使用原键及原请求。声明能力是同步操作，其他调用均为 Promise，写入成功无返回值。

| API | 输入与结果 |
|---|---|
| `capabilities` / `health` | 本地能力声明含 API 版本 1、类型、最大批量与最大返回量。健康查询返回状态及当前索引代次。 |
| `upsert` / `search` | 批量写入记忆 ID、修订号与有限数值向量。模型和维数必须一致。检索按相关度降序返回 ID、修订号及有限分数，欧氏距离需转换成越大越相关的分数。不同模型分数不能直接相加。 |
| `upsertNodes` / `upsertEdges` | 在当前范围先写节点再写边，节点和边均有独立 ID 与来源记忆引用。边端点必须在同一范围和代次。 |
| `traverse` | 指定起点、方向、可选关系集合、深度及数量上限。避免循环，节点和边各不得超过 limit，端点必须在返回节点中。未穷尽时 `truncated` 为 true。 |
| `remove` | 按 `through` 删除对应记忆截至指定修订的派生项及失效的关联边。重复删除安全，旧删除不能影响更新版本。 |
| `rebuild` | `begin` 创建隔离的新代次，重放当前有效记录，再用 `publish` 对比 `previousVersion` 并切换。`abort` 丢弃未发布代次。不得改变权威记忆。 |

## 未来接入约束

SQLite 写入提交后才能派生，撤回、替代、过期和删除均需同步失效。超时不代表操作未提交。失败时保留本地结果和待同步证据，禁止在没有授权时发送正文、来源或向量。重建期间应核对并补齐并发变更后再发布。

候选引用不能直接充当检索结果。未来调用方须在原请求范围内回查 SQLite，核对权限、当前修订、有效期、状态和反馈。丢弃过期、越界、已删除或无法核验的候选。图谱须核对每条边和节点的来源。通过核验后再融合排名、去重并执行完整输出预算。

## 错误

使用 `ProviderError(code, message)`。`INVALID_REQUEST` 表示请求或维度非法，`INVALID_PROVIDER` 表示适配器不合约，`SCOPE_MISMATCH` 表示越界，`VERSION_MISMATCH` 表示代次或修订不符，`IDEMPOTENCY_CONFLICT` 表示同键异请求。以上错误需先修正原因。`ABORTED` 表示取消，不自动重试。仅 `UNAVAILABLE` 和 `TIMEOUT` 的 `retryable` 为真，重试须受剩余预算约束。避免在错误消息中返回敏感数据。
