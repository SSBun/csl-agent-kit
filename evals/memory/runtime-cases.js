// Historical regression labels. Shared corpus; exclude fixtures requiring filters, lifecycle or custom budgets.
const fs = require('node:fs');
const groups = [...Object.values(require('./retrieval-cases')).flat(), ...require('./hybrid-unseen')];
const docs = [], questions = [];
for (const [group, records, tests] of groups) {
  if (records.some(r => r.length !== 2) || tests.some(q => q.length > 2 && q[2]?.context)) continue;
  const labels = new Map();
  for (const [key, text] of records) {
    if (labels.has(key)) continue;
    labels.set(key, docs.length);
    docs.push(text);
  }
  for (const [text, keys] of tests) if (keys.length) questions.push({group,text,gold:keys.map(k=>labels.get(k))});
}
const pairs = [
  ['Which key opens the archive and who holds it?', 'Archive access requires the brass key.', 'The curator holds the brass key.'],
  ['离线账本用哪种校验，失败后怎么办？','The offline ledger uses a SHA-256 checksum.','Quarantine the offline ledger after a failed integrity check.'],
  ['How long do we retain scans, and what purges them?', '扫描件保留九十天。','夜间清扫任务负责删除到期扫描件。'],
  ['谁签发通行证，凭证在哪里验证？','港务局签发临时通行证。','临时通行证在码头入口核验。'],
  ['Which service processes refunds and where does it store receipts?', 'Mistral handles refunds.', 'Mistral stores refund receipts in the glacier bucket.'],
  ['主库和备库分别部署在哪个区域？','The primary database is in Osaka.','The standby database is in Dublin.'],
  ['Which codec and sample rate are used for the voice archive?', '语音档案采用无损 FLAC 编码。','语音档案的采样率固定为 48 kHz。'],
  ['特性开关由谁维护，配置多久刷新一次？','发布小组维护特性开关。','客户端每五分钟重新加载特性开关配置。']
];
for(const [text,a,b] of pairs){questions.push({group:'pair',text,gold:[docs.length,docs.length+1]});docs.push(a,b);}
const distractors=['The iron key opens the gallery vault.','Archive indexes are rebuilt each weekend.','账本导出格式为 CSV。','备份文件使用 SHA-512。','Document scans use grayscale.','保留两年的是会计凭证。','通行证不得转借。','港务局发放装卸许可。','Mistral runs on port 8080.','Support handles disputed invoices.','数据仓库位于东京。','The primary cache runs in London.','音乐采样率为 44.1 kHz。','Voice calls use Opus.','发布小组维护变更日志。','登录令牌每小时刷新。'];
docs.push(...distractors);
const task='Instruct: Retrieve engineering memories that directly help answer the query, including applicable decisions, facts and verified solutions.\nQuery: ';
if (!questions.every(q=>q.gold.every(Number.isInteger))) throw Error('Invalid labels');
fs.writeFileSync(process.argv[2], JSON.stringify({docs,questions,task},null,2)+'\n',{flag:'wx'});
