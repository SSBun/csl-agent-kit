'use strict';
const { fail } = require('../memory/formation/queue');
const str = { type: 'string' },
  bool = { type: 'boolean' };
const choice = (...values) => ({ ...str, enum: values });
const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const list = (items, maxItems) => ({ type: 'array', items, maxItems });
const optional = (s) => ({ anyOf: [s, { type: 'null' }] });
const citation = { entry: str, quote: str };
const fact = obj({
  source: str,
  relation: choice(
    'USES',
    'DEPENDS_ON',
    'STORED_IN',
    'DEFAULT_DATABASE',
    'DEFAULT_MODEL',
    'CURRENT_VERSION',
  ),
  target: str,
  time: choice('unknown', 'exact', 'uncertain'),
  validFrom: optional(str),
  validUntil: optional(str),
  replaces: bool,
});
const metadata = obj({
  kind: choice('fact', 'decision', 'experience', 'preference', 'constraint'),
  summary: str,
  subject: optional(str),
  key: optional(str),
  value: optional(str),
  appliesTo: optional(
    obj(
      Object.fromEntries(
        ['technologies', 'modules', 'topics', 'harnesses', 'scenarios'].map(
          (k) => [k, list(str, 8)],
        ),
      ),
    ),
  ),
});
const item = obj({
  ...citation,
  scope: choice('project', 'user'),
  duration: choice('durable'),
  event: choice(
    'completion',
    'decision',
    'failure',
    'preference',
    'correction',
  ),
  reason: str,
  supporting: list(obj(citation), 9),
  assessment: obj({
    reusable: bool,
    durable: bool,
    useful: bool,
    costlyToRecover: bool,
    verified: bool,
    transient: bool,
    sensitive: bool,
  }),
  candidate: obj({ content: str, applicability: optional(str), metadata }),
  target: optional(
    obj({
      id: str,
      expectedRevision: { type: 'integer' },
      action: choice('revise', 'supersede'),
    }),
  ),
  facts: list(fact, 4),
});
const schema = obj({
  version: choice('formation_v1'),
  reason: str,
  candidates: list(item, 8),
});
const prompt = `\nUse formation_v1 as the exclusive final answer format. All fields required; use null for absent nullable values, [] for empty collections, false for absent flags. No comments or extra keys. Use all three identity strings or three nulls. Use target only for correction. No relationship on user preferences or saved-record corrections. A statement about durability alone does not establish a calendar date or a relative change; use unknown when no effective time is stated. Treat relative effective dates as uncertain. Do not omit qualifiers to fit the schema. Return an empty candidates list if unsupported.`;
function attach(agent, api, observe) {
  const prior = agent.onPayload;
  if (!['openai-responses', 'openai-completions'].includes(api)) return 'local';
  agent.onPayload = async (payload, model) => {
    const body = (await prior?.call(agent, payload, model)) ?? payload;
    const format = { name: 'formation_v1', strict: true, schema };
    const result =
      api === 'openai-responses'
        ? {
            ...body,
            text: { ...body.text, format: { type: 'json_schema', ...format } },
          }
        : {
            ...body,
            response_format: { type: 'json_schema', json_schema: format },
          };
    observe?.(api);
    return result;
  };
  return api;
}
function invalid(path) {
  fail('INVALID_RESPONSE', `Invalid formation_v1 at ${path}`);
}
// Interpret only the closed vocabulary emitted above. Strip nulls after checking required keys.
function decode(s, x, path) {
  if (s.anyOf) return x === null ? undefined : decode(s.anyOf[0], x, path);
  switch (s.type) {
    case 'object': {
      if (
        !x ||
        typeof x !== 'object' ||
        Array.isArray(x) ||
        Object.keys(x).length !== s.required.length
      )
        invalid(path);
      const out = {};
      for (const k of s.required) {
        if (!Object.hasOwn(x, k)) invalid(path + '.' + k);
        const v = decode(s.properties[k], x[k], path + '.' + k);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    case 'array':
      if (!Array.isArray(x) || x.length > s.maxItems) invalid(path);
      return x.map((v, i) => decode(s.items, v, `${path}[${i}]`));
    case 'string':
      if (
        typeof x !== 'string' ||
        !x.trim() ||
        x.includes('\0') ||
        (s.enum && !s.enum.includes(x))
      )
        invalid(path);
      break;
    case 'boolean':
      if (typeof x !== 'boolean') invalid(path);
      break;
    case 'integer':
      if (!Number.isSafeInteger(x) || x < 1) invalid(path);
      break;
    default:
      invalid(path);
  }
  return x;
}
function normalize(raw) {
  const { reason, candidates } = decode(schema, raw, '$');
  for (const c of candidates) {
    const m = c.candidate.metadata,
      n = ['subject', 'key', 'value'].filter((k) => k in m).length;
    if (n !== 0 && n !== 3) invalid('identity');
    if ((c.event === 'correction') !== !!c.target) invalid('target');
    if (
      (c.event === 'preference' || m.kind === 'preference') &&
      c.scope !== 'user'
    )
      invalid('scope');
    if (
      c.facts.length &&
      (c.scope !== 'project' || c.target || c.candidate.content !== c.quote)
    )
      invalid('facts');
    for (const f of c.facts) {
      if (
        (f.time === 'exact') !== !!f.validFrom ||
        (!f.validFrom && (f.validUntil || f.replaces))
      )
        invalid('time');
      for (const date of [f.validFrom, f.validUntil].filter(Boolean)) {
        if (
          !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(
            date,
          ) ||
          !Number.isFinite(Date.parse(date)) ||
          new Date(date.slice(0, 10)).toISOString().slice(0, 10) !==
            date.slice(0, 10) ||
          !c.quote.includes(date)
        )
          invalid('date');
      }
      if (f.validUntil && Date.parse(f.validUntil) <= Date.parse(f.validFrom))
        invalid('interval');
      if (
        f.source === f.target ||
        ![f.source, f.target].every((v) => c.quote.includes(v))
      )
        invalid('endpoints');
    }
  }
  return { reason, candidates };
}
module.exports = { schema, prompt, attach, normalize };
