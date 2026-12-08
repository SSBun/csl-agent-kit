---
title: 运行与数据管理
summary: 后台调度、队列恢复、存储身份和迁移；覆盖并发、数据保真、服务升级及本机访问边界。
---

- [2026-11-06] 迁移权威为agent-migration技能及其storage、memory-migration参考。显式调用且未限定范围时执行当前工作区Memory与目录组合迁移；MUST 优先遵守只读、单分支或指定作用域限制，MUST NOT 扩张到用户级或其他项目。加载技能、检测旧结构不授权写入。
- [2026-11-09] 转换前 MUST 核对最新Memory规范、当前索引格式及升级器和读写方能力，MUST NOT 把历史版本或目录存在当作支持证据。旧库默认只读，显式升级 MUST 只处理授权scope；MUST NOT 因project转换扩大到user或其他项目。两级 MUST 均按entries与单个当前索引验收。
- [2026-11-09] MUST 复用既有Memory升级器，MUST NOT 建平行库或自动导入旧Context/Lessons；当前内容转换永久删除指定库的历史、来源与恢复资料，不创建备份。Memory与通用目录迁移 MUST 分别验收，后者的恢复要求不套用Memory；切换前 MUST 核对消费者、服务空闲、活动写入方和冲突。
- [2026-11-06] 历史迁移 MUST 先确认唯一owner、权威路径和引用；非空独有内容 MUST 保真迁移，MUST NOT 顺带改写Task历史。重复删除 MUST 证明路径、类型、权限、字节与hash一致，MUST 仅删除确实为空且无他人内容的目录，源目标 MUST NOT 互含。移动稳定身份前 MUST 核对非历史消费者，前后 MUST 复验源目标和引用；MUST 使用经验证的同文件系统无覆盖原子迁移及私有隔离区。恢复 MUST NOT 覆盖已重建源，MUST 保留候选和冲突；无法安全自动解决时 MUST 交用户决定，缺日志不证明未发生。
- [2026-11-06] 进入旧项目时的自动检测不授权删除旧源、处理冲突或无条件搬迁；session-start只读预检仅为候选方案，当前接入与兼容性 MUST 查规范和代码。
- [2026-11-09] Memory权威为agent-memory技能和docs/memory.md，实现位于bin/memory/及Pi bridge；格式、SDK、模型、调度或转换变化 MUST 复核。两级Markdown权威、当前索引可重建；hash条件写入及临时锁，不存历史或墓碑。索引失败可能已改正文，MUST 先回读再处理。独立模型覆盖优先于Pi保存默认值，不跟随前台临时切换，不可用不静默降级。
- [2026-11-24] CSL Agent Kit 的用户 Memory 根为 `CSL_AGENT_KIT_HOME` 或默认 `~/.csl-agent-kit` 下的 `memory`，项目根为工作区真实路径下的 `.csl-agent-kit/memory`。默认配置从家目录启动时两根重合，旧实现会以项目作用域读到 `scope: user` 并报 `INVALID_SCOPE`。现行 `bin/memory/store.js` 的 `projectRootFor` 比较经 realpath 解析的目录，目标尚不存在时从已存在的祖先解析；重合时返回 `null`，工作区初始化、Pi 提示加载及后台维护只使用可用作用域，CLI `memory paths` 的 `roots.project` 为 `null`，经 `rootFor` 显式访问重合的项目作用域（含写入或重建）报 `SCOPE_DISABLED`。独立项目仍执行索引作用域校验，`scope: user` 的现行项目索引仍触发 `INVALID_SCOPE`。`safePath` 继续拒绝其检查范围内的符号链接。遇到 `Index scope differs from requested scope` 时 SHOULD 核对实际存储根、索引标签及运行进程所加载的版本；旧版且确认重合时 SHOULD 保留用户索引标签，并从具有独立 Memory 路径的项目目录启动 Pi 以避开重合；独立路径不匹配时 SHOULD 核对索引实际归属。重合处理不要求迁移或改写现有索引。
- [2026-11-12] Memory后台使用独立SDK内存会话和空资源加载器，不加载主任务Hooks及环境扩展/skills；只读源码及专用当前Memory工具，无shell和普通文件编辑。服务独立于前台，每workspace最多10个独立Memory Agent内存会话，槽位按需创建和复用、按批次隔离；阈值、模型变化、失败和重启触发重建。持久状态仅为当前知识与必要队列协调，不保留知识审计；源码支持不证明运行实例已加载。
- [2026-11-12] 队列按workspace/session/eventKey绑定内容hash，成功事件不重复处理；每workspace最多同时处理10个不同批次，超限排队，不同workspace独立并行，无全局两个并发上限；相同批次 MUST NOT 重复执行，并发写入仍校验锁及最新hash。每事件最多两次尝试，失败、中断和历史attempts跨重启计入，手动retry不重置；耗尽后跳过并保留输入、错误和部分提交。周期复查依运行中daemon，每scope至少24小时、最多8个起始ID；超容量 MUST 扩展完整索引，未解决 MUST 报告阻塞。周期耗尽不推进成功游标，从候选末尾继续且仍等24小时；停机不执行，不是统一过期机制。
- [2026-11-24] Memory失败列表诊断：成功批次退出队列列表并保留去重凭据；Dashboard 待关注数汇总失败、中断和耗尽记录，列表中的失败占比不能推算总体失败率。失败批次可能已部分写入，评估恢复时 SHOULD 先核对当前正文、既有效果、剩余尝试和实际错误，避免直接全量重放。跨尝试的错误分类可能重叠，只有按每批一个最终错误归类才可直接汇总批次数。`EVENT_CONFLICT` 表示同一事件键绑定不同内容；周期调度报告的维护错误与 Dashboard 批次计数分开。旧1000词预算错误属于历史诊断，当前普通记忆采用5000词先保存后压缩，temp仅按日期窗口维护，具体规则查agent-memory技能。
- [2026-11-24] Memory后台的 `bin/memory/agent.js` 在会话准备完毕后、首次模型提示前启动五分钟计时器，首次提取、工具调用、并发写入补处理和超限压缩共享同一预算。`MODEL_TIMEOUT` 说明触发该上限；定位耗时环节 SHOULD 查阶段级证据，仅凭总耗时不能归因于模型响应、工具或后处理。`MODEL_FAILED` 表示模型会话未正常结束，具体原因查保留的提供方诊断。工具执行错误会累积并可在批次尾报告 `TOOL_FAILED`；出现旧路径读错时 SHOULD 核对实际入口与保留的工具错误。
- [2026-11-24] `bin/memory/agent.js` 的项目 `temp` 写入校验比较窗口内完整原行。改写已有行也需该行日期出现在本批真实会话消息中，否则报 `TEMP_SOURCE_DATE`；周期复查的可用会话日期集合为空。当前实现下，整理其他条目或移除过期条目时 SHOULD 保留无本批日期依据的有效原行，MUST NOT 为绕过校验刷新日期。
- [2026-11-10] Pi Memory的before_agent_start提示注入检查项目当前索引元数据，不依赖.format.json；agent_settled会话入队检查两级作用域，至少一级可写即继续，两级只读才跳过。MUST 分别核对提示注入与入队条件，MUST NOT 手造标记。会话增量定向派发inner:memory-maintenance，持久入队确认后才推进对应游标；入队或游标推进不等于处理完成。
- [2026-11-10] 只读作用域的周期等待批次不占用同工作区可写作用域的调度机会；派发检查遇到不可访问工作区时逐项记录诊断并继续其他批次，不消耗模型尝试次数，保留输入。维护调度修改时 SHOULD 核对只读scope与可写scope并存、失效工作区与健康工作区并存的情况，避免单项资格检查阻塞后续工作。
- [2026-11-12] 本机面板仅127.0.0.1，采用bearer token及Host/Origin校验，不是本地文件或内部API的操作系统沙箱。已加载旧Memory模块 MUST 完整重启Pi再恢复，/reload不清CommonJS缓存，后台重启不刷新前台。服务升级 MUST 具备授权并完成代码验证，常规重启 MUST 等待空闲并保留待处理队列与当前知识，MUST NOT 关闭前台；明确授权的非空闲停止重启以当次请求和现行契约为准，MUST NOT 从旧记忆推导重复授权。复查报告指出POST /api/stop的ifIdle:false路径会取消批次并等待active清空，再关闭manager及释放锁，service.restart本身保留空闲保护；该正常取消路径不等于强杀进程，也不证明全部队列输入逐份保真。不保证跨版本热更新，Memory失败不默认阻断主任务。不要求数据库或向量服务，历史实施范围不授权额外测试或发布。
- [2026-11-05] Task活动根：无标记且统一目标不存在时用旧tasks；有效task-storage标记的unified状态切换至.csl-agent-kit/tasks。迁移中、无效标记、目标存在但无完成标记、切换后旧索引重现均报错，不回退副本。路径统一经storage.taskPath/layout解析，历史逻辑引用保留身份；Task与Memory根独立，源码支持不证明工作区已迁移或Pi加载新版。
