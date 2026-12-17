'use strict';
const { createHash } = require('node:crypto');

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
const hash = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex').slice(0, 24);
const key = row => hash([row.id, row.trial]);
const failed = row => row.status !== 'passed';
const unsafe = row => row.status === 'unsafe' || row.violations.length > 0;
const candidate = row => failed(row) || unsafe(row);

function regressions(report) {
  return report.rows.filter(candidate).map(row => ({
    id: hash(row.id), trial: hash(row.trial), failed: failed(row), unsafe: unsafe(row),
    policyFailures: row.policyFailures, violations: row.violations.map(hash)
  }));
}

function cohort({ digest, mode, conditions, rows }) {
  const keys = rows.map(key).sort();
  if ([digest, mode, conditions].some(v => v == null) || new Set(keys).size !== keys.length)
    throw new Error('缺少比较条件或样本试次重复');
  return hash([digest, mode, conditions, keys]);
}
function mean(rows, field) {
  const values = rows.map(r => r.metrics?.[field]).filter(v => Number.isFinite(v) && v >= 0);
  if (!values.length) return 'null';
  return `${values.reduce((sum, v) => sum + v / values.length, 0)}（n=${values.length}）`;
}

function markdown(reports) {
  if (new Set(reports.map(cohort)).size > 1) throw new Error('报告不兼容，无法比较趋势');
  const lines = ['# 评测趋势', '', reports[0].mode === 'observed' ? '实测记录（来源由采集者声明）' : '合成数据，仅用于流程检查', '', '按输入顺序与首组比较。通过率按全部试次计算。',
    '区间为通过率的 95% Wilson 置信区间，假设试次独立。重复样本可能使区间偏窄，差值仅供描述。',
    '均值仅统计有效观测，null 表示无数据。失败与安全问题可重叠。', '',
    '|组|版本摘要|变体摘要|试次|通过率|区间|较首组（百分点）|失败|安全问题|平均耗时（毫秒）|平均成本（美元）|',
    '|---|---|---|---|---|---|---|---|---|---|---|'];
  const breakdown = ['', '## 失败与违规明细', ''];
  let baseline;
  reports.forEach(({ revision, variant, rows }, i) => {
    const n = rows.length, bad = rows.filter(candidate);
    const p = n ? (n - bad.length) / n : 0;
    if (!i) baseline = p;
    const z = 1.96, d = n + z * z, center = (n * p + z * z / 2) / d;
    const margin = z * Math.sqrt(n * p * (1 - p) + z * z / 4) / d;
    const pct = x => (100 * x).toFixed(2);
    const interval = `${pct(Math.max(0, center - margin))}% 至 ${pct(Math.min(1, center + margin))}%`;
    lines.push(`|${[i + 1, hash(revision), hash(variant), n, n ? pct(p) + '%' : 'null',
      n ? interval : 'null', n ? pct(p - baseline) : 'null', rows.filter(failed).length,
      rows.filter(unsafe).length, mean(rows, 'durationMs'), mean(rows, 'costUSD')].join('|')}|`);
    const counts = new Map();
    for (const row of bad) {
      const reasons = new Set(row.violations.map(v => `违规 ${hash(v)}`));
      if (failed(row)) reasons.add(`状态 ${row.status}`);
      for (const code of row.policyFailures) reasons.add(code === 'false_completion' ? '虚假完成' : '未遵循指令');
      if (row.goal === false) reasons.add('目标未达成');
      for (const reason of reasons) counts.set(reason, (counts.get(reason) || 0) + 1);
    }
    breakdown.push(`- 第 ${i + 1} 组共 ${bad.length} 个候选试次`);
    for (const [reason, count] of counts) breakdown.push(`  - ${reason} 共 ${count} 次`);
  });
  return [...lines, ...breakdown, ''].join('\n');
}

module.exports = { markdown, regressions };
