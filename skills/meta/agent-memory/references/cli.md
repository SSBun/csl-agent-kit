# 共享记忆 CLI 契约

## 入口与存储

```bash
csl-agent-kit memory --help
csl-agent-kit memory init --name project-a --workspace /path/to/project --json
csl-agent-kit memory retrieve --query "依赖安装" --workspace /path/to/project --json
csl-agent-kit memory get --id mem_ID --scope user --json
csl-agent-kit memory remember --input-file request.json --json
csl-agent-kit memory revise --input-file - --json
```

源码工作区使用 `node bin/csl-agent-kit.js memory`。运行需要 PATH 中的 `sqlite3 >=3.35`，并启用 FTS5 和 JSON；不自动下载依赖。不需要 Python、embedding 模型或常驻服务。沿用包的 Node >=18 要求。

记忆数据库为 `$CSL_AGENT_KIT_HOME/memory/memory.sqlite`，默认用户根为 `~/.csl-agent-kit`。新建目录使用 0700，数据库使用 0600；安全边界是本机操作系统用户权限，项目 ID 不是授权凭证。不要对不可信进程开放该用户数据根。

正文在 `memories.content`，来源也在权威记录中。`search_text` 是可重建的规范化词项流，FTS5 使用 external-content 模式引用它，不另存完整 Markdown 正文。修订历史会保留旧正文，因此更新会增加历史存储；这与重复保存当前正文不同。默认使用 SQLite rollback journal，事务及 5 秒 busy timeout 协调本机并发。

不读取或迁移旧 Memory 文件。无导入导出、向量、知识图谱或后台整理。

## 项目身份

初始化只创建项目身份文件和本机登记，不写入记忆，不覆盖已有身份。

```json
{
  "schemaVersion": 1,
  "projectId": "prj_0195dff2-9c4a-7b21-a8e6-2c72f90b935a",
  "name": "project-a"
}
```

身份文件为项目的 `.csl-agent-kit/memory.json`。从当前目录向上寻找最近的身份文件；Git 工作区不越过仓库根目录。没有身份文件时，Git 项目在仓库根目录初始化，其他项目在指定工作目录初始化。

建议将身份文件提交到 Git。同一身份的 clone/worktree 共享记忆；目录移动后读取同一文件即可更新本机目录映射。新机器只有身份，没有自动同步的记忆。独立 fork 应由用户显式决定新身份，第一版不提供自动重置或合并身份命令。

除 init 外，请求可指定：

```json
{"scope":{"kind":"user"}}
```

```json
{"scope":{"kind":"project","projectId":"prj_0195dff2-9c4a-7b21-a8e6-2c72f90b935a"}}
```

不指定 scope 时，使用当前项目文件。显式项目 ID 必须已在本机登记。用户级操作无需项目文件。项目目录映射仅辅助记录，本地路径不决定项目身份。范围内不存在的 ID 统一返回 NOT_FOUND。

## 输入输出

`--input-file <文件>` 或 `--input-file -` 接收最多 1 MiB 的 JSON 对象。便捷参数包括 `--scope`、`--project`、`--query`、`--id`、`--name`、`--workspace`、`--dry-run`。JSON 和参数不能重复指定同一字段；未知字段报错。所有命令不交互。

成功退出码 0，stdout 为 JSON：

```json
{"apiVersion":1,"ok":true,"data":{}}
```

失败退出码 1，`--json` 时 stderr 为 JSON，stdout 为空：

```json
{"apiVersion":1,"ok":false,"error":{"code":"REVISION_CONFLICT","message":"记忆版本已变化，请重新读取后再更新。"}}
```

帮助输出为文本。成功结果始终为 JSON，即使省略 `--json`；该参数控制错误的机器可读格式。

常见错误：INVALID_INPUT、PROJECT_NOT_INITIALIZED、INVALID_PROJECT、PROJECT_NOT_FOUND、NOT_FOUND、REVISION_CONFLICT、IDEMPOTENCY_CONFLICT、MEMORY_PURGED、SQLITE_UNAVAILABLE、SCHEMA_UNSUPPORTED、STORE_BUSY、STORE_ERROR、IO_ERROR。

## remember

```json
{
  "scope":{"kind":"user"},
  "content":"用户希望用中文回答。",
  "applicability":"与该用户交流时",
  "basis":"user-stated",
  "sources":[{"type":"user","uri":"session:当前会话标识/message:消息标识","excerpt":"用户明确表达的偏好"}],
  "idempotencyKey":"session-123:remember-language-1"
}
```

content 必填，最多 16000 个 UTF-16 字符；applicability 可选，最多 2000。applicability 是供 Agent 判断的自然语言提示，第一版不自动执行其中的条件；范围和状态过滤由核心强制执行。basis 必填：user-stated、observed、inferred。前两者进入 active，inferred 进入 candidate，默认不检索。basis 是来源声明，不是服务独立验证结果；不得虚构引用或用户确认。

sources 必须有 1 到 10 项，每项包含 type、uri，可选 digest、excerpt。type 支持 user、file、task、session、url。来源只保存引用和可选片段，不复制整份文件。服务不自动访问来源或执行其中的内容。

返回 data.outcome 为 created 或 duplicate，data.memory 为记忆记录。仅对同一范围、正文、适用条件、依据、来源和当前状态完全一致的记录去重。不同来源的近似内容不会自动合并；第一版不判断语义冲突。

所有实际写入请求均需非空 idempotencyKey，最多 200 字符。同一范围内的相同键和相同规范化请求重放原结果；改换操作或请求内容则返回 IDEMPOTENCY_CONFLICT。幂等记录保存原操作响应快照，其中可能包含正文；这属于操作重放数据，不是另一份可编辑的权威正文。重放结果是原提交快照，不代表当前最新状态，需 get 确认。

## retrieve

```json
{
  "query":"依赖安装",
  "includeUser":true,
  "budget":{"maxItems":10,"maxChars":12000}
}
```

项目范围默认包含用户级记忆；includeUser=false 仅当前项目。用户范围始终仅用户级。只返回 active，按 FTS5 BM25 分数和 ID 排序，无跨项目扩展。

查询采用词项 AND，不开放原始 FTS 运算语法；标点作为分隔。英文使用 unicode61 分词，汉字使用连续双字词项和短语匹配；中文连续片段至少两个汉字。该方案支持中文子串线索，但不提供中文语义分词、同义词或词义判断。混合中英文可使用空格表达关键词。

预算默认 10 条、12000 个正文 UTF-16 字符；最大 50 条、100000 字符。maxChars 仅限制返回正文，不包括来源和其他元数据，不等于模型 token 预算。最多扫描前 200 个已按范围和状态筛选的候选；存在省略或正文裁剪时 truncated=true，单条正文裁剪时 contentTruncated=true。需要完整内容时使用 get。结果还包括来源、版本、匹配原因和分数。没有匹配返回空 items。

## get

```json
{
  "id":"mem_记录标识",
  "history":true,
  "historyLimit":20
}
```

按 ID 读取当前范围内的完整记录，包括已撤回和已替代记录。可选 revision 指定历史版本。history 返回按版本倒序的历史（包括当前版本），默认 20，最多 100；nextBeforeRevision 非空时，用 beforeRevision 继续分页。历史读取不绕过当前范围。

## revise

```json
{
  "id":"mem_记录标识",
  "expectedRevision":1,
  "content":"该项目现使用 npm 管理依赖。",
  "basis":"observed",
  "sources":[{"type":"file","uri":"package.json","digest":"来源内容哈希"}],
  "status":"active",
  "idempotencyKey":"session-123:revise-package-manager-1"
}
```

完整替换正文、适用条件、依据和来源；省略 applicability 会清空它。不允许变更 ID 或 scope。status 可选：candidate、active、superseded、retracted；inferred 不允许 active。无论当前状态为何，都必须提交新依据和来源才能修订。服务不证明新依据真实。

写入事务校验 expectedRevision，成功后版本加一并保存修订快照。冲突时重新 get 并核对，不直接改成新版本重试。

## forget

```json
{
  "id":"mem_记录标识",
  "expectedRevision":2,
  "mode":"retract",
  "reason":"用户要求停止使用该偏好。",
  "idempotencyKey":"session-123:forget-language-1",
  "dryRun":true
}
```

retract 将状态设为 retracted，版本加一，保留历史。purge 删除当前正文、修订、反馈、关联幂等响应中的原内容与 FTS 逻辑记录；旧请求仅保留键、请求哈希和 MEMORY_PURGED 墓碑响应，阻止旧写入重试重新创建该记忆。两者均要求 reason、expectedRevision；实际写入需要幂等键。dryRun=true 或 CLI --dry-run 仅预览、不修改该记忆，也不占用幂等键；数据库初始化和项目登记仍可能发生。

purge 不承诺清除外部备份、客户端输出、文件系统快照或 FTS 内部历史页的所有物理字节。不可将其描述为取证级擦除。会保留不含原正文的当前删除操作响应和 reason；reason 不应重复敏感正文。旧请求重试返回 MEMORY_PURGED；使用新幂等键主动提交正文仍属于新的写入。

## feedback

```json
{
  "id":"mem_记录标识",
  "expectedRevision":2,
  "kind":"outdated",
  "comment":"当前配置已经变化，需要复核。",
  "idempotencyKey":"session-123:feedback-config-1"
}
```

kind 为 useful、outdated 或 incorrect。反馈绑定所读版本；不改变正文、状态、版本或排名，不自动触发后台处理。需要修正时另行 revise 或 forget。
