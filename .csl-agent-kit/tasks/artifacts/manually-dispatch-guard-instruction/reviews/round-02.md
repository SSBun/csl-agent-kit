# Review round 02

- Schema: task-review-report/v1
- Task: manually-dispatch-guard-instruction
- Round: 02
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/manually-dispatch-guard-instruction/evidence/dad8398c707163cf3fc596071cd08f5dc4b01644b8a07748e2f024af36d56d97.json#dad8398c707163cf3fc596071cd08f5dc4b01644b8a07748e2f024af36d56d97
- Task fingerprint: a2f170ebf413f5cb6d90a771db0ad5fe44cfe31b97cd41691ae816316a91cfe2
- Outcome: no blocking findings
- Mode: independent subagent
- Run: 01a255c3-9989-7137-bf2a-27196e21a852

## Reviewer feedback

实际模式：independent subagent，独立只读审查。仅使用 read／grep／find／ls；未执行 CLI、测试或验证脚本，未修改文件及任务状态。

审查范围与快照：对照 `manually-dispatch-guard-instruction` 的 T1–T4、Scope 及新增的“自然语言明确派发，无需命令或固定前缀”要求，检查本轮四个交付文件，并追踪 `bridge.js`、`runtime.js`、`guard-chat.ts` 和 `csl-guard.ts` 的相关调用。指定快照为 `dad8398c707163cf3fc596071cd08f5dc4b01644b8a07748e2f024af36d56d97`；本轮结论针对工作区实际读取的内容，快照身份仍有下述验证限制。

**Findings: none.**

未发现有充分证据支持的、后果实质性的遗漏。静态追踪确认：

- 自然语言派发工具在支持该能力的原可写查看端所提交的人工轮次开放，执行时校验当前输入编号、原查看连接和逐字摘录；成功提交后消费该输入的一次性派发能力。
- 请求复用既有手动投递入口。Pi 浮窗先关闭，再保留连接提交；桥接重新校验写入权、执行代次、目标空闲状态及未知或未结束的投递。
- 目标消息保留手动来源和既有任务授权提示；回执依赖实际消息接收记录，同编号不同原文被拒绝，未知结果阻止后续派发。
- 手动投递路径不直接修改自动监督开关或计划，自动监督的已完成干预评估排除了手动投递。

**Unverified risks**

- **快照身份与差异未独立核验。** 已读取快照清单，但工具边界不允许计算文件哈希或取得 Git 差异，无法独立证明当前文件与指定快照逐字一致，也无法排除审查期间漂移。影响 Target：T1–T4；快照验证受阻，需主会话补充前后比对结果。此报告不能替代当前快照一致性确认。
- **实际模型的自然语言识别表现未验证。** 自然语言探针按预设输入直接生成工具调用，证明的是工具开放时机、调用约束和投递链路，不能证明实际模型能可靠识别明确派发、完整提取限制，或区分引用、否定与条件请求。影响 Target：T4；本轮运行时验证受禁止执行的边界限制。作者已明确披露该限制，未将其作为已完成的真实模型验证。
- **运行证据与源码的版本绑定不足。** 三份结果 JSON 为断言摘要，快照未包含 `/tmp` 观察脚本的哈希；其中超时脚本等待人工轮次在短时间内超时，而当前 daemon 的 `TURN_MS` 为 120000，所读材料未说明该观察运行采用的具体版本或临时配置。影响 Target：T3 的超时后监督保留及自动回归证明；对应运行证据的版本核验受阻，需主会话补充运行版本及配置记录。

**Previous findings**

已阅读 Round 01 报告。此前无未结 TR-ID，本轮未新增阻塞项。此前的快照身份限制仍存在；本轮补读了手动及自动回归观察源码，但运行证据的版本绑定仍未完整建立。

**Checks performed**

完成要求与入口映射、人工轮次工具切换、当前输入及连接归属、逐字摘录和一次性消费、浮窗关闭与连接保留、目标状态复查、投递去重、接收与未知状态，以及手动结果和自动监督消费者的静态检查。未重新运行任何检查。

**Author evidence examined**

读取了 `natural-dispatch.json`、`natural-automatic-regression.json`、`natural-manual-regression.json`，以及提供的 `observe.mjs`、`observe-regression.mjs` 和 `observe-delivery.mjs`。这些属于作者既有观察，本轮仅核对源码中的场景与断言，不将其表述为独立复现结果。

**Coverage limits**

未操作真实 Guard，未验证真实模型，未独立复核语法、TypeScript 类型或技能质量检查，也未进行无关仓库审计。审查范围限于所交付实现及其直接相关调用路径。
