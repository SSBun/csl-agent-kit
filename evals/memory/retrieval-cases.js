'use strict';
// Labels are evaluation-only. Each family has its own isolated workspace.
const sets={
 regression:[
  ['transport',[['a','The request timeout is 30 seconds'],['b','The connection pool size is 8'],['c','The database timeout is 2 seconds']], [['network deadline',['a']],['请求超时',['a']],['连接池大小',['b']],['database timeout',['c']],['request retries',[]]]],
  ['packages',[['a','依赖安装使用 pnpm'],['b','部署必须经过持续集成']], [['package manager',['a']],['安装依赖',['a']],['deployment',['b']],['package signature',[]]]],
  ['experience',[['a','Use batching for slow database queries',{kind:'experience',appliesTo:{modules:['reports'],technologies:['sqlite']}}],['b','A storage module only uses sqlite for tests',{kind:'fact',appliesTo:{modules:['storage'],technologies:['sqlite']}}]], [['slow queries',['a'],{technologies:['sqlite'],modules:['billing']}],['数据库慢查询',['a']],['storage module',['b']]]],
  ['versions',[['a','The default worker limit is 9',{verifiedAt:'2025-02-01T00:00:00.000Z'}],['stale','worker limit 3',{needsVerification:true}],['expired','worker limit 1',{validUntil:'2020-01-01T00:00:00.000Z'}]], [['worker limit',['a']],['worker limit 1',[]]]],
  ['duplicates',[['a','formatter policy prettier'],['a','prettier is the formatter'],['b','formatter is eslint']], [['formatter',['a','b']],['prettier',['a']]]],
  ['budget',[['a','Compression policy: gzip. '+ 'Repeated detail. '.repeat(120),{summary:'Compression policy: gzip.'}],['b','Compression policy for images: webp.']], [['compression policy',['a','b'],null,100]]]
 ],
 holdout:[
  ['recovery',[['a','备份恢复前先检查完整性'],['b','仅生产环境开启数据加密']], [['restore backup',['a']],['encryption',['b']],['backup encryption',[]]]],
  ['delivery',[['a','Release pipelines need a manual approval'],['b','rollback requires a snapshot']], [['发布审批',['a']],['回滚快照',['b']],['release rollback',[]]]],
  ['isolation',[['a','Use a lock to serialize concurrent writes',{kind:'experience',appliesTo:{modules:['cache'],technologies:['sqlite']}}],['b','SQLite query plans use indexes',{kind:'fact',appliesTo:{modules:['search'],technologies:['sqlite']}}]], [['并发写入',['a'],{modules:['sync'],technologies:['sqlite']}],['并发写入',['a']],['query plans',['b']]]],
  ['identity',[['a','Token expiration is 45 minutes'],['b','Session refresh uses cookies']], [['令牌过期',['a']],['会话刷新',['b']],['cookie expiration',[]]]],
  ['distinct',[['a','The default serializer is JSON'],['a','default serializer JSON.'],['b','The default serializer is not XML'],['c','Default serializer JSON for logs only']], [['default serializer',['a','b','c']],['serializer logs',['c']]]],
  ['limits',[['a','Archive quota 128 MB',{verifiedAt:'2025-03-01T00:00:00.000Z'}],['stale','Archive quota 64 MB',{needsVerification:true}],['expired','Archive quota 32 MB',{validUntil:'2021-01-01T00:00:00.000Z'}]], [['archive quota',['a']],['quota 32',[]]]],
  ['compact',[['a','Tracing uses Jaeger. '+'Diagnostic details. '.repeat(100),{summary:'Jaeger tracing.'}],['b','Tracing uses Zipkin for mobile.']], [['tracing',['a','b'],null,85]]]
 ]};
module.exports=sets;
