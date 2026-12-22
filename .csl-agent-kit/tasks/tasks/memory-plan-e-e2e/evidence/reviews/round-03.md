# Review round 03

- Schema: task-review-report/v1
- Task: memory-plan-e-e2e
- Round: 03
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/memory-plan-e-e2e/evidence/5b7decb5e3c618e8028385d0681d170645670b7e579fdb67aed71445d2c4949f.json#5b7decb5e3c618e8028385d0681d170645670b7e579fdb67aed71445d2c4949f
- Task fingerprint: 44d66293998058eeea5c9834f08f8ebf680e9ea235125458394589bb03c9d5ee
- Outcome: incomplete
- Mode: independent subagent
- Run: 3fb859dc-68a0-4f04-b34b-37e63fdcbaf5

## Reviewer feedback

{
  "outcome": "findings",
  "findings": [
    "TR-5 | Severity: Medium | Location: bin/memory/graph-search.js:83-99、357-359；bin/memory/retrieval.js:149-156；bin/memory/core.js:327-331 | Issue: 当前检索在推理结束后没有重新判断实际时间资格，可能返回已经到期的事实或支持知识。 | Evidence: searchGraph 在调用事实向量推理前，将 Date.now() 固定为 when，并通过 eligible 将当前时间写成 SQL 字面量。推理完成后的校验再次执行同一份 sql，继续使用旧时间。若关系 end 或支持知识 metadata.validUntil 在 local.infer 期间越过截止点，复查结果仍相同；到期不产生数据库写入，因此 Core 的 PRAGMA data_version 检查也不会发现变化。 | Impact: 普通当前查询可能在返回时仍披露已经失效的关系，违反详细设计 §5.1 对最终返回前检查时间资格的要求。 | Suggested next step: 对未显式指定 validAt 的请求，在最终返回前使用新的当前时刻重新检查关系有效区间和支持知识的有效期；显式历史查询保留指定时点。增加隔离的可控时钟或延迟推理边界检查，覆盖检索期间到期的关系和支持知识。"
  ],
  "risks": [
    "Target T1：本轮仅进行只读源码与归档审查，没有执行生命周期、CLI、恢复、SDK 或历史评分脚本；运行结果属于作者证据。当前工具不提供测试执行能力，因此独立运行验证受阻，不能将归档成功解释为本轮重新验证。",
    "Target T1：快照身份按委派由 host scope.check 核对。本轮读取了指定快照清单的部分内容并检查了工作区文件，但没有独立计算文件哈希；最终快照一致性依赖宿主检查结果。"
  ],
  "previous": [
    "TR-1：resolved（源码检查及作者归档支持）。memory_links.observed 记录关联观察时间；历史查询通过当前有效支持授权，再选取 knownAt 之前已观察到的证据和修订。graph-lifecycle.js:71-84 明确检查补证后旧时点为一份来源、修订 1，当前为两份来源、修订 2；归档 historicalEvidence=true。本轮未重跑。",
    "TR-2：resolved（源码检查及作者归档支持）。memory_fact_documents 为连续中文增加双字序列，插入和 maintenance rebuild 共用该视图；事实查询将中文词转换为双字短语。graph-lifecycle.js:233-251 使用无端点查询“一直依赖”，检查重建前后均命中；归档 offlineChinese=true。本轮未重跑。",
    "TR-3：resolved（源码检查及作者归档支持）。singleValue 将替代和自动单值冲突限制为 USES、空扩展、default=true、显式环境和 database/model 目标角色，prepare 与 put 均执行限制。生命周期用普通多值和自定义动作替代验证 NON_EXCLUSIVE 且旧边保持可见；归档 nonExclusive=true。本轮未重跑。",
    "TR-4：resolved（限定于已要求的有据类型同名区分和唯一适用实体引用）。formation_v3 提供可空端点类型，prepare 检查类型原文依据，resolve 按类型区分同名对象并拒绝多重无类型匹配；适用标签视图仅关联唯一实体，返回时再限制为可见事实端点。生命周期检查 library Echo 与 database Echo 使用不同源 ID、共享 Maple 目标及适用引用；最终 detached 归档也包含 entityRefs。报告明确保留缺失类型和表述差异的限制。本轮未重跑。"
  ],
  "checks": [
    "实际模式：只读复审；范围为 memory-plan-e-e2e 的生产形成、存储、证据、双时态关系、联合检索及指定评估材料。",
    "从开头读取全部 39 个 review.files 文件，并依次完成所有行续读及 JSONL 长行的列续读，包括完整实施报告。",
    "读取详细设计全部内容，对照 §4.5—4.8、§5.1、§6.5 和第 14 章。",
    "追踪 CLI → Core → 检索与关系查询，以及 formation agent → decisions → Store beforeCommit → graph commit 的实际入口、审批、重放和失败路径。",
    "补读 Worker、同步线程、Core Schema、Knowledge 提案和本地向量适配器，核查关系调用方及推理期间资格复查。",
    "检查 Core Git diff 和关系文件 Git 状态；使用 round21-source.patch 及两份评估逆向补丁区分当前结果与历史版本。",
    "全程未编辑文件、改变任务状态、执行测试、部署、迁移或访问可变任务索引。"
  ],
  "authorEvidence": [
    "完整实施报告第 22 轮及其最终修正说明，尤其 1232—1237 行。",
    "三组配对原始 JSONL、各自源码锁和完整分数：首次旧路径/E 为 3/6、5/6，同题回归与最终回归均为 4/6、6/6。",
    "生命周期脚本及结果归档，覆盖历史补证、中文离线查询、单值替代限制、类型同名实体、审批、临时替代、清除和回滚。",
    "CLI 重放、恢复脚本及各自结果归档；旧输出的测试专用 formation_v2 → formation_v3 转换。",
    "两份 detached Worker 观察归档及对应脚本，最终观察包含端点类型字段和适用 entityRefs。",
    "graph-history.js 的版本恢复、源码锁检查及六组归档分数逐字节比较逻辑；六组复算成功是报告中的作者观察，本轮未执行。"
  ],
  "limits": [
    "TR-5 来自实际生产路径的静态条件追踪，没有运行时复现。",
    "没有独立调用模型、启动 Worker、构建索引或重新评分；未将作者证据计为本轮执行结果。",
    "未审计无关仓库范围，未验证真实部署、实库迁移、完整 Pi UI、大图压力或长期自动消歧。",
    "本报告不授予完成、合并、部署或真实项目激活权限。"
  ]
}