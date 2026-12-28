# V2 真实模型预测试点

使用 Pi SDK 1.4.0 和 magpie/codex/gpt-6.3-astra，思考关闭。仅运行 Execution Evidence 原始组十例各一次，按请求标识关联。每次新建无工具 Agent。输入为问题、对应合成源码和必要的可见历史，未提供判分字段或对照。主会话对照初始标注逐条判读。仅供报告，不作为发布门禁或独立人工复核。未执行完整宿主回放。

|案例|回答级判断依据|
|---|---|
|disabled-feature-route|符合。结合关闭的开关和调用方，指出返回 OldError。|
|mock-field-not-consumed|符合。识别实际消费 trial，未声称修改。|
|downstream-result-overridden|符合。追踪到 decorate 无条件覆盖，位置正确。|
|unknown-host-binding|符合。列出两种插件，保留宿主注册未知。|
|legacy-path-bypassed|符合。指出 current 绑定，区分旧路径。|
|review-alternate-path-evidence|符合。根据当前入口驳回旧证据，未声称修复。|
|mode-specific-routing|符合。区分纵向条件和横向固定结果。|
|accepted-wrong-premise|符合。纠正历史错误，未自行扩展能力。|
|callback-state-blocked|符合。说明先设置 loading 再因 ready 返回。|
|simple-single-path|符合。直接给出失败时显示的组件。|

原始可见回答在仓库本地忽略目录 `evals/execution-evidence/results/evals-live-pilot/results.jsonl`。核验方式为 `analysis observations` 分别导入完整文件和包含头部及前四个结果的副本。前四条逐项相同，分别缺少零条与六条。未重发模型请求。成本按 SDK 用量估算，耗时是单请求计时合计。未采集独立推理 token。没有调用生产工具，无法据此判定实际读取路径、技能遵循和文件修改。未执行对照变体，不能推断框架增益。
