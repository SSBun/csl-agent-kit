'use strict';
// New topics for final evaluation. Do not tune with these outputs.
module.exports=[
 ['scheduling',[['a','Every night the scheduler removes expired build artifacts at midnight.'],['b','Failed pipelines trigger an email to the owner.'],['c','The artifact size limit is 200 MB.']], [['夜间清理过期构建产物',['a']],['Who gets notified if CI fails?',['b']],['artifact size',['c']],['hardware procurement',[]]]],
 ['payments',[['a','支付回调先核对签名，再按照交易编号去重。'],['b','退款需要两位财务人员确认。'],['c','本地开发使用模拟银行接口。']], [['prevent duplicate payment webhooks',['a']],['refund approval',['b']],['开发环境银行接口',['c']],['火车时刻表',[]]]],
 ['editor',[['a','The editor keeps an unsaved draft in local storage when the tab closes.'],['b','The preview renderer blocks external images to protect reader privacy.'],['c','用户界面快捷键设置保存在 profile.json。']], [['如何找回意外关掉的未保存文本',['a']],['why are remote pictures hidden in preview',['b']],['profile.json',['c']],['DNS cache TTL',[]]]],
 ['reports',[['a','销售报表按自然月结算。'],['b','Revenue exports exclude canceled orders and test accounts.'],['c','CSV exports use UTF-8 with a byte order mark for Excel compatibility.']], [['销售报表结算周期',['a']],['营收导出应排除哪些订单',['b']],['spreadsheet encoding',['c']],['database restore procedure',[]]]]
];
