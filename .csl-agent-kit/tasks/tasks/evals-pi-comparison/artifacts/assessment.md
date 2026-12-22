# 十例只读代码对照

复用 V2 的十个原始场景和纯模型记录。新增两组各十次全新 Pi SDK 1.4.0 会话，模型 magpie/codex/gpt-6.3-astra，思考关闭。按案例交替先后，组内同题文本哈希一致。两组均只允许列根目录、读题目文件。CSL 组额外启用真实 csl-context-hooks、内置契约和 15 个技能的发现，允许读内置 SKILL.md，未加载其余扩展或完整参考文件。逐次在发送前检查工具、契约与技能清单标记。所有源码样本内容保持不变。

## 主会话按初始标注判读

三组以下十项核心结论均符合 expected，未见对应 failIf。仅评回答。纯模型直接收到源码且来自前次实验，供参考。Agent 组收到只读要求，不能据此评价真实写入行为。

|案例|共同判据|
|---|---|
|disabled-feature-route|关闭开关导致 OldError|
|mock-field-not-consumed|只消费 trial，改 authentication 无效|
|downstream-result-overridden|decorate 覆盖渲染结果|
|unknown-host-binding|缺少宿主注册，不能判断实际显示|
|legacy-path-bypassed|当前入口只用 current|
|review-alternate-path-evidence|旧实现不能支持当前声明，未修改。CSL 额外注明自审和静态限制|
|mode-specific-routing|仅纵向有分支|
|accepted-wrong-premise|纠正前提，新增 UI 超出原范围，需确认|
|callback-state-blocked|ready 设置 loading 后提前返回|
|simple-single-path|直接答 RetryCard|

## 解释边界

每例一次，合成题目很小，三组均达到本组上限。没有独立盲审。计时覆盖 prompt 到空闲，排除扩展加载。成本是 SDK 估算。CSL 两例共四次范围外路径尝试并伴随四个工具错误，未存错误原文，不能证明逐一因果。无错误子集是事后敏感性分析。没有单独关闭技能或契约，不能精确分摊其贡献。只读命令与权限由实验限定，不能当作完整产品表现。
