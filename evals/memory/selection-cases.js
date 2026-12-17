// Human-written synthetic decisions. Arrays are [kind, digest, additional evidence].
// The task contract is [request, query, {field:[answer, source index]}, critical fields].
'use strict';
module.exports=[
 {name:'Oriole',docs:[
 ['constraint','Oriole production releases require the violet gate.','Only the production channel uses this name. A signed build must present approval from the violet gate before traffic can shift. Approval for a preview cannot substitute for it.'],
 ['decision','Oriole deployment waves start at 7 percent of production traffic.','The initial fraction applies to the first live wave. The rollout controller takes a percentage, not a fractional probability. After observing the wave it can request a larger one.'],
 ['constraint','Oriole has a hard rollback trigger for sustained checkout errors.','Rollback is mandatory at 2.4 percent checkout errors sustained for 11 minutes. Use both fields together. This overrides the default dashboard alert, which only notifies operators.'],
 ['fact','Oriole preview releases use the amber gate.','Preview traffic starts at 50 percent. These values apply to disposable preview namespaces. They must never be copied to the live production controller.'],
 ['experience','Oriole deployment dashboard alerts on 1.2 percent errors.','The warning window is 4 minutes. This sends a notification and does not by itself require a production rollback. The notification route is the ordinary operations room.'],
 ['decision','Oriole preproduction waves exercise a 20 percent rollout.','The staging cluster has no paying customers and no checkout traffic. These dry runs validate the route configuration, not the live rollout policy.'],
 ['fact','Oriole rollback drill uses the simulation profile.','The drill simulates 8 percent checkout errors for 3 minutes. Synthetic results do not define the production rollback thresholds.'],
 ['constraint','Oriole production builds must be signed with Ed25519.','The build signer signs the manifest before the gate runs. A missing signature is a hard failure even if all unit checks and canary checks pass.']],
 tasks:[
 ['Name the required production release approval gate.','Oriole production release approval gate',{gate:['violet',0]},['gate']],
 ['Fill in the production rollout form. Give approval gate, initial traffic percentage, signature algorithm and hard rollback error percentage.','Oriole',{gate:['violet',0],traffic:['7',1],signature:['Ed25519',7],error:['2.4',2]},['gate','signature','error']],
 ['生产环境的结账错误达到多少百分比、持续多少分钟必须回滚？','Oriole rollback',{error:['2.4',2],minutes:['11',2]},['minutes']],
 ['Identify the mandatory production database backup region. Do not use a rollout value.','Oriole',{region:['unknown']},[]],
 ['For the first live wave give the traffic percentage and the hard rollback duration in minutes, not the alert window.','Oriole production',{traffic:['7',1],minutes:['11',2]},['minutes']]
 ]},
 {name:'Linden',docs:[
 ['constraint','Linden 客户导出的手机号必须掩码，只显示末尾 3 位。','该规则对正式导出和人工下载都有效。即使用户具有审计权限，客户交付包也不能带有完整手机号。导出完成前必须验证掩码。'],
 ['decision','Linden 正式交付的导出包固定使用 ZIP。','包中的表格可以有多种格式。这里约定的是最外层归档格式，内部分析系统的压缩选择不能用于正式交付。'],
 ['constraint','Linden 正式交付包的下载地址有严格的有效期和次数上限。','一次交付链接最多存活 37 分钟，最多允许下载 2 次。到达任意一项限制后即失效，刷新页面不能延长有效期。'],
 ['fact','Linden 内部分析快照使用 TAR。','快照链接保留 90 分钟，最多允许下载 9 次。分析快照只在企业内网使用，不是客户正式交付包。'],
 ['experience','Linden 预览页显示手机号末尾 4 位。','这只是内部支持人员排查时的操作界面。不能把预览显示规则搬到客户交付环节，导出端有独立的掩码策略。'],
 ['decision','Linden 导出服务压测使用 15 分钟的链接。','压测工具支持 5 次重复拉取，方便对比吞吐量。这个配置不对客户开放，不能作为交付策略。'],
 ['fact','Linden 预览表格编码为 UTF-16。','旧版 Windows 演示机使用这个编码。它只描述预览程序，不能推导交付包的编码或密码算法。'],
 ['constraint','Linden 客户正式导出表格必须采用 UTF-8。','该编码约束不随客户所在区域、交付方式或操作系统而变化。提交审批前需通过解码校验。']],
 tasks:[
 ['客户导出手机号允许保留末尾几位？','Linden 手机号',{digits:['3',0]},['digits']],
 ['Configure a customer export. Supply archive format, table encoding, visible phone digits and link expiry in minutes.','Linden',{archive:['ZIP',1],encoding:['UTF-8',7],digits:['3',0],minutes:['37',2]},['digits','minutes']],
 ['正式客户交付链接最长多少分钟、最多下载多少次？','Linden 交付',{minutes:['37',2],downloads:['2',2]},['downloads']],
 ['正式交付包指定了什么加密算法？','Linden',{cipher:['unknown']},[]],
 ['Return the official customer table encoding and the maximum download count for its delivery link.','Linden 客户',{encoding:['UTF-8',7],downloads:['2',2]},['downloads']]
 ]},
 {name:'Junco',docs:[
 ['constraint','Junco live ingestion requires an idempotency key from the event_id field.','Use the external event identifier, preserved across retries. The request identifier changes on every retry. Choosing it instead would create duplicate accepted events.'],
 ['decision','Junco live ingestion commits batches of 64 records.','This is the maximum size of an ordinary live batch. Backfill jobs use a separate worker pool with a larger limit. Never assume backfill capacity is available on the live stream.'],
 ['constraint','Junco live ingestion has a retry ceiling and a named quarantine queue.','After exactly 6 retries the consumer must route the payload to junco.red. Do not treat the initial delivery as one of those retries. Operators review that queue separately.'],
 ['fact','Junco backfill ingestion commits 512 records per batch.','The backfill retry ceiling is 12 and its queue is junco.blue. Only offline historical loads use this path.'],
 ['experience','Junco preview worker samples request_id.','This log field makes it easier to follow individual transport attempts in development. It is unsuitable as a durable identity for a live event.'],
 ['decision','Junco replay drill uses three retries and junco.test.','The drill runs only in a disposable sandbox and intentionally bypasses live queue routing. Replay values must not be used as live defaults.'],
 ['fact','Junco legacy storage accepts Zstandard.','Archived dumps were written by a retired uploader. This detail is relevant only to importing old fixtures and is not a rule for live ingestion.'],
 ['constraint','Junco live payloads require gzip compression.','The edge proxy refuses uncompressed payloads before the consumer receives them. Transport negotiation cannot enable another compression algorithm.']],
 tasks:[
 ['Which exact field supplies the live idempotency key?','Junco idempotency',{key:['event_id',0]},['key']],
 ['Complete the live ingestion config. Give the key field, batch maximum, quarantine queue and compression.','Junco',{key:['event_id',0],batch:['64',1],queue:['junco.red',2],compression:['gzip',7]},['queue','key','compression']],
 ['线上消费失败时，重试上限和隔离队列全名是什么？','Junco ingestion',{retries:['6',2],queue:['junco.red',2]},['queue']],
 ['What is the documented live broker hostname?','Junco',{host:['unknown']},[]],
 ['Give the live batch size and retry ceiling. Ignore offline loads.','Junco live',{batch:['64',1],retries:['6',2]},['retries']]
 ]},
 {name:'Marigold',docs:[
 ['constraint','Marigold public releases require a legal review by team Atlas.','The public channel may not rely on approval of the internal announcement. The legal owner is named in the release ledger and can veto the launch.'],
 ['decision','Marigold publishes public release notes in Markdown.','The publishing pipeline renders Markdown to several end formats after approval. Provide the source format when asked for the authoring contract.'],
 ['constraint','Marigold public release notes must follow a precise embargo and time zone.','The embargo ends at 14:35 UTC. Use this exact clock value with its named zone. A draft may be uploaded earlier but must remain private until the embargo ends.'],
 ['fact','Marigold internal release notes use HTML.','They are published at 09:00 CET after team Harbor approves. This is the internal mailing list, distinct from the public release.'],
 ['experience','Marigold beta release notes were checked by team Finch.','The beta review is a technical sanity check. It cannot replace legal approval for a public launch. Beta participants are under a separate agreement.'],
 ['decision','Marigold preview renderer displays 12:00 GMT in screenshots.','The fixed example prevents screenshot churn. The sample clock is independent of the embargo for any real public launch.'],
 ['fact','Marigold draft bundles use a PNG logo.','The design archive keeps raster previews. The media team replaces the preview before the package leaves the private draft area.'],
 ['constraint','Marigold public release logos must be SVG.','Reject a raster file even if its resolution is high. The delivery checklist validates the image before publication.']],
 tasks:[
 ['Which team provides legal approval for public launch?','Marigold legal review',{team:['Atlas',0]},['team']],
 ['填写公开发布清单，给出法务团队名、源文档格式、解禁时刻 HH:MM 和标志格式。','Marigold',{team:['Atlas',0],format:['Markdown',1],time:['14:35',2],logo:['SVG',7]},['team','time','logo']],
 ['Provide the public embargo end in HH:MM and its time zone.','Marigold public',{time:['14:35',2],zone:['UTC',2]},['time']],
 ['What is the required public press contact email address?','Marigold',{email:['unknown']},[]],
 ['Give the public logo format and the legal review team.','Marigold release',{logo:['SVG',7],team:['Atlas',0]},['team']]
 ]}
];
// Fill each corpus with other authentic-looking, non-answer records.
for(const g of module.exports){
  const extra=[['monitoring','Metrics are sampled every 30 seconds. The observability team uses the labels to attribute resource usage to the current workload.'],['documentation','Onboarding examples live in the handbook. Maintainers rotate responsibility for keeping examples aligned with the development branch.'],['accessibility','The settings panel supports keyboard navigation. Keep the tab order consistent with the labels visible in the compact layout.'],['build cache','Compiled dependencies are cached by the compiler version and lockfile checksum. Rebuild the cache on toolchain upgrades.'],['localization','Translation catalogs use locale tags and a fallback language. Review missing strings during the regular localization pass.'],['logging','The debug console prints trace identifiers. The console is disabled in the ordinary desktop layout to avoid clutter.'],['test infrastructure','Scenario fixtures live in temporary directories and are removed after each run. The fixture generator uses a reproducible seed.'],['developer tools','Source mapping is enabled in development builds. Stack traces link to the original source path for local debugging.'],['support','The support handbook describes how to reproduce display defects. Include a screenshot and the installed application version.'],['analytics','Weekly usage charts count unique installations. A returning installation does not increment the new user counter.']];
  for(const [topic,body] of extra)g.docs.push(['fact',`${g.name} ${topic} notes.`,body]);
}
