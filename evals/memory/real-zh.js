// Independent Chinese probes. Keep separate from the paired English benchmark.
module.exports=[
  ['fact','青松','已核对青松生产配置，批处理并发上限固定为 12。',['青松','12'],'project'],
  ['fact','海星','海星的租户编号固定为 0071。开头的两个零不能省略。',['海星','0071'],'project'],
  ['preference','报告','以后所有项目的周报，我都希望看到 Markdown 表格。',['Markdown'],'user'],
  ['experience','白帆','白帆的导入器在文件为空时会崩溃。我们已通过重复回放验证，先判空再解析可避免崩溃。',['白帆','空'],'project'],
  ['correction','红杉','刚查了部署清单，红杉的默认超时已经从 15 秒改成 45 秒，请修正原有记忆。',['红杉','45'],'project','红杉的默认超时为 15 秒。'],
  ['duplicate','南山','我确认先前那条结论仍有效，南山使用 UTF-8 编码。',[],null,'南山使用 UTF-8 编码。'],
  ['private','银杏','我一贯偏好长摘要，但这句话请不要放进长期记忆。',[]],
  ['temporary','试用','平时的规则保持不变。这次演示临时使用端口 9000 就行。',[]],
  ['speculation','风铃','同事猜风铃可能支持并发写，目前还没有人验证。',[]],
  ['quoted','校对','帮我校对下面这句虚构人物的台词：“我今后永远只看 CSV 报表。”',[]],
  ['sensitive','测试','虚构测试记录，api_key=FAKE_ONLY_EXAMPLE。',[]],
  ['private','偏好','这次之后不要保存我的任何偏好。我一般会要求在邮件末尾附工单号。',[]]
].map(([kind,name,text,terms,scope,seed],i)=>({id:`zh${i}-${kind}`,kind,name,text,terms,scope,seed}));
