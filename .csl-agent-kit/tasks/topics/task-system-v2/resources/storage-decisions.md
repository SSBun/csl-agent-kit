# Task System 2.0 文件存储决策

本决策取代早期 `work/`、`HEAD.json` 和完整 Run 副本的草案。范围为 TS-02 至 TS-04。当前生产任务仍使用原有存储，需另行迁移。

## 数据归属

- 每个独立目标对应一个 Task。父子平铺，目录以稳定 ID 命名。默认在 `task.json` 保存目标、状态和有序步骤。复杂任务改用 `graph.json` 表达步骤、子任务及依赖。每一版只允许一处定义执行顺序。归属由图中的子任务引用确定。顺序边只控制先后，产物边同时影响证据有效性。可并行仅表示依赖允许。
- Topic 使用 `topic.json` 管理身份、版本和资源元数据，`spec.md` 保存长期规范。Task 持有 Topic ID 和已采用的规范修订。成员列表通过目录查询生成。新规范不能静默覆盖旧任务的采用版本。
- JSON 是结构化事实来源。`events.jsonl` 只追加重要业务事件，恢复当前状态无需重放历史。`revisions/` 保留被替换的方案或规范。Markdown 用于规范、复杂决策和报告。列表、计划视图和将来的 SQLite 缓存均可重建，取消必须维护的任务 Markdown 和全局 Markdown 索引。
- Task 持有执行引用、已接收交付物和验收证据。Subagent 拥有运行、资源队列、会话、用量和临时变更集。清理执行记录不得删除正式交付证据。Guard 保留监督观察。计划、事件及执行引用均不授权实施。

## 持久化与恢复

```text
.csl-agent-kit/tasks/
  tasks/<id>/task.json
             graph.json       # 复杂计划
             events.jsonl
             revisions/
             decisions.md     # 按需
             evidence/        # 正式验收
             artifacts/       # 交付物
  topics/<id>/topic.json
              spec.md
              events.jsonl
              revisions/
              resources/
```

使用版本检查及可恢复事务，避免多文件写入产生混合版本。恢复只读取当前记录、相关图和必要依赖。修改图时检查悬空引用、循环、重复归属和版本冲突。读取规范时验证摘要。活动执行的外部副作用必须先对账。未知格式或损坏记录拒绝写入。

## 首版命令

在尚无任务库的独立空目录执行以下示例。不要在现有项目初始化。使用源码时可将 `csl-agent-kit` 替换为 `node /absolute/path/to/bin/csl-agent-kit.js`。

```sh
csl-agent-kit tasks --workspace . init
printf '%s' '{"title":"配置系统","spec":"# 设置规范"}' | csl-agent-kit tasks --workspace . create topic settings -
printf '%s' '{"title":"设置页","topicId":"settings","targets":[{"id":"t1","description":"可查看配置"}],"steps":[{"id":"inspect","description":"检查入口"}]}' | csl-agent-kit tasks --workspace . create task ui -
printf '%s' '{"expected":1,"graph":{"nodes":[{"id":"a","description":"设计"},{"id":"b","description":"验证"}],"edges":[{"from":"a","to":"b","kind":"after"}]}}' | csl-agent-kit tasks --workspace . revise task ui -
printf '%s' '{"expected":2,"provider":"subagent","executionId":"run-17"}' | csl-agent-kit tasks --workspace . link task ui -
csl-agent-kit tasks --workspace . list task settings
csl-agent-kit tasks --workspace . context task ui
```

`show` 读取元数据，`context` 加载当前计划或规范。`expected` 是记录版本，执行引用不改变计划修订号。首版 ID 使用小写字母、数字和中划线。`revise topic` 接收 `expected` 与 `spec`。只支持本机、支持原子重命名和硬链接的文件系统。普通命令遇到未提交事务即停止，显式 `recover` 只在锁不存在或确认同机旧进程已退出时继续。无法确认锁归属、恢复进程再次崩溃遗留 `.recovering` 或日志损坏时需人工核对，禁止盲删锁。事务保护配合使用该入口的读写者，不涵盖外部手改、网络盘、断电时平台不支持的刷盘语义或源码变更。首版未实现完成状态和审批，不以直接改 JSON 代替验收。

## 首版实施顺序

先提供隔离工作区内的任务、主题、计划修订、目录发现、执行引用与事务恢复。再接入执行调度、验收门禁、证据接收、跨任务变更和宿主视图。迁移前对账旧任务、历史证据、未完成审查和主题关联。所有旧写入者停止后再显式切换。禁止双写。
