# 更新单条记忆

`memory update` 需要支持 `node:sqlite` 的 Node.js。使用 `node bin/csl-agent-kit.js memory update --input-file request.json --json`，或从标准输入传入 `--input-file -`。先用 `memory get` 读取原记录。以下为示例，提交时应替换 ID、版本、来源和幂等键。

```json
{
  "scope": {"kind": "project"},
  "id": "mem_example",
  "expectedRevision": 3,
  "idempotencyKey": "orion-correction-2026-01",
  "content": "Orion uses Maple.",
  "basis": "user-stated",
  "metadata": {"kind": "fact", "subject": "Orion", "key": "database", "value": "Maple"},
  "sources": [{"type": "user", "uri": "entry-42", "excerpt": "Orion uses Maple."}],
  "relationships": [{
    "sourceIndex": 0,
    "relationship": {
      "source": "Orion", "predicate": "USES", "target": "Maple",
      "fact": "Orion uses Maple.", "customPredicate": null, "qualifiers": {}, "time": "unknown"
    }
  }]
}
```

## 更新约定

- 仅更新同一范围内的有效记忆。已有的 `kind`、`subject` 和 `key` 不能变更或移除。对没有结构化身份的文本，调用方仍需判断语义是否相同。真实的知识替换应使用替代流程。
- `content`、`basis` 和完整的 `sources` 必填。省略 `applicability` 会清空适用条件。省略 `metadata` 保留原属性，提交时提供完整属性。不要把其他知识的来源复制到本条记忆。
- `relationships` 表示当前版本的完整项目关系支持集合。`sourceIndex` 从 0 开始，指向 `sources`。一条关系有多个支持来源时分别声明。新事实必须同时出现在正文和指定来源的摘录中。关系的时间替换走已有审批流程。
- 保留旧关系可以传 `{"edgeId": 12, "sourceIndex": 0}`。仅接受旧版本已支持的本项目关系及包含原事实的证据。调用方必须确认新措辞仍表达该事实。`[]` 明确取消当前记忆对全部关系的支持，不删除历史或其他记忆的支持。有关联时修改正文或适用条件必须显式传入集合。全局记忆的图关联继续由属性和证据派生。
- 新的代理纠错提案需要审批。无法保留关系证据或身份发生变化时会产生冲突。旧的 `revise` 和已暂存的提案仍走原路径。
- `updated` 保留 ID 并递增版本，`unchanged` 不创建版本。重试相同请求使用原幂等键。发生 `REVISION_CONFLICT` 后重新读取，再决定是否重新提交。原版本的反馈和证据仍保留。

## 索引恢复

主库事务同时维护版本、证据、关系支持、FTS5 和待同步记录。每个范围内同一 ID 仅保留最新待同步事件。向量同步按范围核对实际记录和版本，成功后只确认开始同步前的事件。修改证据时，已有向量的模型和输入摘要一致即可复用。旧向量缺少摘要时第一次修订可能重新计算。

`memory inspect --json` 的 `data.pendingIndexUpdates` 显示当前范围未确认的事件数。向量服务不可用时主库更新仍然有效。后续写入、托管模型启动或 `memory sync --scope project --json` 可继续处理。全局范围使用 `--scope user`。外部服务没有现成索引时，需要在授权范围内先执行 `memory reindex`。禁用嵌入时不会为清空队列自动启用服务。
