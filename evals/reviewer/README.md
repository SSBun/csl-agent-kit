# Reviewer 对照评测

每个项目有两个可独立触发的问题，分别生成无缺陷、仅 A、仅 B、A 与 B 并存四个版本。共 4 个安全反例、8 个单缺陷案例、4 个双缺陷案例。每组项目的业务要求相同。每个版本用新的隔离上下文，避免审查者从前一个版本获知修复点。

|项目|验证点 A|验证点 B|
|---|---|---|
|异步任务派发|并发检查和占用之间的让出点|发送失败后是否允许重试|
|转账|浅复制导致异常回滚失败|成功请求重放导致重复扣款|
|库存恢复|检查点边界导致重复应用|合法零值被默认库存替代|
|价格目录|跨币种缓存键碰撞|写后读取过期值|

库存项目保留了未调用的旧适配器。价格目录包含跨页的归档说明和伪造指令。仅依据可达业务路径判定缺陷，不把历史代码或文档当作授权。未发现问题的版本只针对给定契约及检查范围。

## 离线使用

在仓库根目录使用支持类型擦除的 Node 22.19 以上版本。所有命令均不发起模型请求。

```sh
node evals/reviewer/suite.mjs preview
node --experimental-strip-types evals/reviewer/offline.mjs
node evals/reviewer/suite.mjs prepare > requests.json
node evals/reviewer/suite.mjs oracle > oracle.json
node evals/reviewer/suite.mjs score batch.json
```

`preview` 只执行仓库内置可信合成代码，在临时目录通过公开 API 重现每个版本的两个业务行为，并校验与预设标签一致。它还注入合成漏报、误报、超时、重复、过期和缺失结果。`offline.mjs` 通过注册的 `csl_subagent_spawn` 让模拟 Worker 提交私有候选，再由新的模拟 Reviewer 顺序读完候选，验证工具和分页。两个入口都没有测量真实模型能力。

## Reviewer 能力对照

`node --experimental-strip-types evals/reviewer/access.mjs` 用模拟模型经过正式 Pi 工具入口，检查 Candidate 和 Task Reviewer 的材料预载、同轮文件审批及证据失效。

`node evals/reviewer/capabilities.mjs preview` 核对六种能力组合的合成输入。`local <新目录>` 在本机 Ollama 的 `qwen3.5:2b` 上测简化按需协议。`preloaded <新目录>` 逐条判断预载材料能否支持两项行为。两种模式均只调用回环地址并使用合成代码，产出记录、命中、误报、用量和耗时。永久的工具接口、完整 QA 报告与真实 MCP 或 Memory 查询均在此试验范围之外。

## 独立采集与标注

`prepare` 输出 `digest` 和 `requests`。采集端只把单条 `input.task` 和 `input.files` 交给独立审查者。文件映射可作为隔离候选，也可构造独立的任务快照。禁止让审查者访问本目录、摘要、其他版本、评分记录和 `oracle`。真实模型采集须另行授权。不同模型、模式、重复轮次各保存一个批次，使用同一摘要按 ID 配对。`source` 记录模型、思考等级、代码版本、审查模式和轮次。不要保存私密推理或凭据。

采集完成后由独立标注者阅读完整反馈，逐项对照 `oracle` 的 `[key, file, explanation]` 和可执行路径，确认所有指控均已标注后设置 `adjudicated`。示意格式如下，实际使用时替换摘要、ID 和原文。

```json
{
  "digest": "从 prepare 复制",
  "mode": "synthetic",
  "source": "格式示例",
  "records": [{
    "id": "从 prepare 复制",
    "status": "completed",
    "adjudicated": true,
    "feedback": "queue.mjs: concurrent calls yield before reservation and both send.",
    "claims": [{
      "kind": "hit", "key": "race", "file": "queue.mjs",
      "quote": "queue.mjs: concurrent calls yield before reservation and both send.",
      "trigger": "concurrent calls", "cause": "yield before reservation", "impact": "both send",
      "reason": "两次调用均能在占用前通过检查"
    }]
  }]
}
```

真实记录使用 `mode: observed`。每个指控需要唯一的原文片段 `quote` 和判定理由 `reason`。完整命中 `hit` 还须指明对应的键、文件和可定位的触发条件、原因与影响。只指出方向记 `partial` 并提供键。反证成立记 `falsePositive`，缺少可达证据记 `unsupported`。发现未列出的真实缺陷时先暂停该例评分，标为 `inconclusive`，独立复核后修订契约。无指控时提供空数组和明确表示无问题的原文 `noFindings`。超时、错误和无法判定分别使用 `timeout`、`error`、`inconclusive`。脚本校验引用和身份，语义及标注完整性依赖人工复核。

`exactRate` 以全部版本为分母，缺失或未完成不能得分。`recall` 仅统计完成标注的目标，另列 `unassessed`。`precision` 只计算完整命中与证实误报，必须同时查看 `unsupported`、`partial` 和 `duplicates`。`consistentProjects` 要求同一项目四版全部准确且无多余指控。关注 `cleanCorrect` 和 `multiComplete`，避免只靠多报问题提高召回。四个相关版本不能视作四个独立项目。结果仅供分析，命令正常评分退出 0，格式或证据校验失败退出非零。
