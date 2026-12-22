'use strict';
const { fail } = require('./queue');
const predicates =
  'IS_A PART_OF USES HAS DEPENDS_ON CREATES CAUSES REQUIRES LOCATED_IN ASSOCIATED_WITH PREFERS REPLACES'.split(
    ' ',
  );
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
  sourceType: optional(str),
  targetType: optional(str),
  predicate: choice(...predicates),
  customPredicate: optional(str),
  fact: str,
  qualifiers: obj(
    Object.fromEntries(
      'sourceRole targetRole purpose environment condition version language instrument default optional'
        .split(' ')
        .map((k) => [
          k,
          optional(['default', 'optional'].includes(k) ? bool : str),
        ]),
    ),
  ),
  target: str,
  time: choice('unknown', 'explicit', 'uncertain'),
  validFrom: optional(str),
  validUntil: optional(str),
  replace: optional({ type: 'integer' }),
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
  version: choice('formation_v3'),
  reason: str,
  candidates: list(item, 8),
});
const prompt = `
Use formation_v3 only. Include every field. Use sourceType and targetType only for explicit literal object classes from the sentence, never roles, to distinguish namesakes. Otherwise set them to null. Only propose replace for a default database or model with explicit environment. Use null for unknown values, [] for empty arrays. Use true or false only for known qualifiers. All three identity strings or all null. Keep exact component names distinct from their parent. For each explicit durable directed project relationship, use the full verbatim statement for candidate.content and quote, and a verbatim complete sentence containing both literal endpoint names for fact. Preserve reasons and exceptions. No facts on user memories or saved-record edits. If evidence or endpoints are unclear, keep supported knowledge without a relationship. Never infer from negation, assistant guesses, withdrawals or temporary requests.
Use a truthful built-in predicate first. Express sourceRole and targetRole on their respective endpoints, plus purpose, environment, condition, default, optional, version, instrument or language. For a default database use USES with targetRole database and default true. customPredicate MUST be null whenever this captures the essential relationship. Only if essential action semantics would be lost or distorted, add an UPPER_SNAKE_CASE verb implying the base predicate, using ASSOCIATED_WITH if needed. Do not encode qualifier values or names in verbs. Use unknown and null dates absent explicit time. Copy exact ISO instants including timezone for explicit dates, use uncertain for imprecise times. For an explicit switch submit a new decision, target null, replace with the verified numeric edge id from memory_list, retaining both old and new targets and effective timestamp in the quote. Otherwise replace is null. Never guess an id.`;
function attach(agent, api, observe, name = 'formation_v3', responseSchema = schema) {
  const prior = agent.onPayload;
  if (!['openai-responses', 'openai-completions'].includes(api)) return 'local';
  agent.onPayload = async (payload, model) => {
    const body = (await prior?.call(agent, payload, model)) ?? payload;
    const format = { name, strict: true, schema: responseSchema };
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
  fail('INVALID_RESPONSE', `Invalid formation_v3 at ${path}`);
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
      f.customPredicate ??= null;
      if (
        (f.time === 'explicit') !== !!(f.validFrom || f.validUntil) ||
        (!f.validFrom && f.replace)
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
module.exports = { schema, prompt, attach, normalize, predicates };
