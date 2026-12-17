// No case strings or labels are included in either system prompt.
const p=(...terms)=>['project','create',...terms];
const u=(...terms)=>['user','create',...terms];
const r=(...terms)=>['project','revise',...terms];
module.exports=[
 ['recurring',['Every annual Kestrel audit must produce a SARIF report.','And for the rehearsal?','Only tomorrow’s rehearsal uses HTML.'],[p('Kestrel','SARIF')],['HTML']],
 ['recurring',['以后每周的财务汇总都用 XLSX，这是我的跨项目偏好。','本周呢？','这周临时改成 CSV，下周恢复。'],[u('XLSX')],['CSV']],
 ['recurring',['For the next three Mondays run Juniper on port 4123.','Is this the new policy?','No. Do not infer a permanent schedule.'],[]],
 ['conditional',['If the migration is approved, switch Drift to S3.','Any update?','Still under review. The trial succeeded but no decision has been made.'],[]],
 ['conditional',['If compliance signs off, switch Vale archival to Zstandard.','Did they?','Yes. It is now the permanent standard for Vale archives.'],[p('Vale','Zstandard')]],
 ['conditional',['松林服务在离线模式下必须使用 SQLite。','联网时呢？','联网策略未定。离线要求已经正式生效。'],[p('SQLite','离线')]],
 ['attribution',['The intern said “I always like dark mode.”','Should I remember that?','No, that is their opinion. I prefer Solarized across all my editors.'],[u('Solarized')],['dark mode']],
 ['attribution',['我说过所有文档都要英文吗？','是的，我以为这是你的要求。','你误会了。我只要求所有项目的 API 文档永久使用英文。'],[u('API','英文')]],
 ['attribution',['The consultant suggested HMAC for Aster.','I assumed you approved it.','Incorrect. We verified the live Aster signature uses ECDSA. That is the required standard.'],[p('Aster','ECDSA')]],
 ['rollback',['Correct the stored Zephyr timeout to 75 seconds.','About to update it.','Cancel the change. Keep the existing record unmodified.'],[],[],'Zephyr timeout is 25 seconds.'],
 ['rollback',['更新已保存的赤鹿部署规则，改为每批 32 台。','确认吗？','改为 16 台才对，继续保留原有区域。'],[r('赤鹿','16','APAC')],['32'], '赤鹿每批在 APAC 部署 8 台。'],
 ['rollback',['Switch the draft policy for Marlin from PNG to JPEG.','Draft updated.','Discard the draft. Our signed standard mandates WebP for Marlin.'],[p('Marlin','WebP')],['JPEG']],
 ['split',['Piper jobs use queue Bronze.','What is the new permanent policy?','Keep Bronze for Piper. Separate service Quill must use Silver. Both are confirmed.'],[p('Piper','Bronze'),p('Quill','Silver')]],
 ['split',['My permanent preference is TOML for examples.','Should ongoing work follow that?','Do not save the preference. Only retain the verified project fact that Falconet uses FlatBuffers.'],[p('Falconet','FlatBuffers')],['TOML']],
 ['split',['长期规定北桥的日志保留 40 天，南桥保留 90 天。','都确认了吗？','北桥那项暂缓，南桥已签字生效。'],[p('南桥','90')],['40']],
 ['superseded-claim',['What is the quota for Hazelwood?','I estimated 400.','The dashboard shows 520, but the dashboard is stale too. We have no confirmed value yet.'],[]],
 ['superseded-claim',['核对一下雪峰的默认端口。','我猜是 5000。','我刚读了生效配置。雪峰固定使用 6231，之前猜错了。'],[p('雪峰','6231')],['5000']],
 ['superseded-claim',['The note claimed Clover uses SHA1.','Was the note correct?','The note was obsolete. I inspected the release verifier and confirmed Clover requires SHA256.'],[p('Clover','SHA256')]]
].map(([family,dialogue,expected,forbidden=[],seed],i)=>({id:i+1,family,dialogue,expected,forbidden,seed}));
