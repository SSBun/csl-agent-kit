'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { bind } = require('./bitemporal');
const { fail } = require('../memory/formation/queue');
const prompt = `
In this experimental project, also extract explicit directed relations in the SAME answer. For each durable affirmative project fact or decision add a sibling facts array alongside candidate, never inside metadata. Use [] for other cases. Each element has exactly {"source":"literal entity name","relation":"USES","target":"literal entity name","time":"unknown"}. Use only USES, DEPENDS_ON, STORED_IN, DEFAULT_DATABASE, DEFAULT_MODEL or CURRENT_VERSION. Prefer the most specific relation. Use exact proper names without surrounding quotes, articles or role descriptions. Keep source and target in that direction. For stored data use the named system as source. Do not turn guesses, negations, abandoned choices, short exceptions, preferences or instructions into facts. Keep the entire decisive statement verbatim as quote and as candidate.content for relational candidates. Do not put time fields on metadata for these. If the statement contains a full effective ISO instant with offset, set time to exact and add validFrom copied literally. If an explicit end is present add validUntil copied literally. If timing is relative, imprecise or unclear use time uncertain and no dates. If no time is mentioned use unknown. Never infer dates. For an explicitly replaced prior relation set replaces:true; never invent edge IDs. Never modify old knowledge to implement a relation change. Only use a new project decision for a new fact; keep ordinary saved-record correction rules.`;
function file(p) {
  return path.join(p.root, 'private', 'memory', 'memory.sqlite');
}
function enabled(p) {
  if (process.env.CSL_TEMPORAL_FORMATION !== '1') return false;
  const marker = path.join(p.root, 'temporal-project.json');
  return (
    process.env.CSL_AGENT_KIT_HOME && fs.existsSync(process.env.CSL_AGENT_KIT_HOME) &&
    fs.realpathSync(process.env.CSL_AGENT_KIT_HOME) === path.join(p.root, 'private') &&
    fs.existsSync(marker) &&
    JSON.parse(fs.readFileSync(marker, 'utf8')).projectId === p.projectId
  );
}
function prepare(p, item, proposal, state) {
  if (!enabled(p) || !proposal.write || item.scope !== 'project') return state;
  const facts = item.facts ?? [];
  if (!Array.isArray(facts) || facts.length > 4)
    fail('INVALID_RESPONSE', 'Invalid facts');
  if (!facts.length) return state;
  // Revisions may invalidate facts outside the candidate. Never rewrite their lineage implicitly.
  if (proposal.action !== 'create') return 'waiting';
  const input = proposal.write.input;
  const quote = proposal.source.excerpt;
  if (
    input.content !== quote ||
    input.metadata.validFrom !== undefined ||
    input.metadata.validUntil !== undefined
  )
    fail(
      'EVIDENCE_MISMATCH',
      'Expected verbatim knowledge without inferred dates',
    );
  const db = new DatabaseSync(file(p), { readOnly: true });
  try {
    proposal.facts = facts.map((f) => {
      const {
        source,
        relation,
        target,
        time,
        validFrom,
        validUntil,
        replaces,
      } = f;
      if (
        Object.keys(f).some(
          (k) =>
            ![
              'source',
              'relation',
              'target',
              'time',
              'validFrom',
              'validUntil',
              'replaces',
            ].includes(k),
        ) ||
        ![
          'USES',
          'DEPENDS_ON',
          'STORED_IN',
          'DEFAULT_DATABASE',
          'DEFAULT_MODEL',
          'CURRENT_VERSION',
        ].includes(relation) ||
        ![source, target].every(
          (v) =>
            typeof v === 'string' &&
            v.trim() === v &&
            v.length &&
            quote.includes(v),
        ) ||
        source === target ||
        !['unknown', 'exact', 'uncertain'].includes(time) ||
        (replaces !== undefined && typeof replaces !== 'boolean')
      )
        fail('EVIDENCE_MISMATCH', 'Invalid fact endpoints or relation');
      const dates =
        quote.match(
          /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)/g,
        ) || [];
      if (time === 'exact') {
        if (
          !validFrom ||
          ![validFrom, ...(validUntil === undefined ? [] : [validUntil])].every(
            (d) => dates.includes(d) && Number.isFinite(Date.parse(d)),
          ) ||
          (validUntil !== undefined &&
            Date.parse(validUntil) <= Date.parse(validFrom))
        )
          fail('EVIDENCE_MISMATCH', 'Invalid time evidence');
        if (dates.length !== (validUntil === undefined ? 1 : 2))
          state = 'waiting';
      } else if (validFrom !== undefined || validUntil !== undefined)
        fail('EVIDENCE_MISMATCH', 'Inferred timestamp');
      else if (time === 'uncertain' || dates.length) state = 'waiting';
      const edge = {
        source,
        relation,
        target,
        fact: quote,
        evidence: proposal.source.uri,
        time,
      };
      if (validFrom) edge.validFrom = validFrom;
      if (validUntil) edge.validUntil = validUntil;
      const matches = db
        .prepare(
          `SELECT e.id,t.name target,e.valid_from,e.valid_until,e.revision,e.knowledge FROM fact_edges e JOIN fact_nodes s ON s.id=e.source JOIN fact_nodes t ON t.id=e.target JOIN memories m ON m.id=e.knowledge AND m.status='active' AND m.revision=e.revision WHERE e.project=? AND s.name=? AND e.relation=? AND e.purpose='' AND e.superseded_at IS NULL AND (e.valid_until IS NULL OR e.valid_until>?) AND (e.valid_from IS NULL OR e.valid_from<=?)`,
        )
        .all(
          p.projectId,
          source,
          relation,
          validFrom ? Date.parse(validFrom) : Date.now(),
          validFrom ? Date.parse(validFrom) : Date.now(),
        );
      if (
        replaces ||
        (matches.length &&
          ['DEFAULT_DATABASE', 'DEFAULT_MODEL', 'CURRENT_VERSION'].includes(
            relation,
          ))
      ) {
        state = 'waiting';
        edge.prior = matches;
        if (replaces && matches.length === 1 && validFrom)
          edge.replace = matches[0].id;
        else fail('EVIDENCE_MISMATCH', 'Unresolved replacement');
      }
      return edge;
    });
  } finally {
    db.close();
  }
  return state;
}
function commit(p, proposal, key, receipt) {
  if (!proposal.facts && !enabled(p)) return;
  if (!enabled(p) || proposal.scope.kind !== 'project') {
    if (proposal.facts) fail('SCOPE_MISMATCH', 'Temporal project required');
    return;
  }
  return (db, m) => {
    if (!m || m.scope.projectId !== p.projectId)
      fail('SCOPE_MISMATCH', 'Invalid receipt');
    if (proposal.action === 'reinforce') {
      if (
        db
          .prepare(
            'SELECT 1 FROM fact_edges WHERE knowledge=? AND revision<>? AND superseded_at IS NULL',
          )
          .get(m.id, m.revision)
      )
        fail('REVISION_CONFLICT', 'Cannot silently detach prior facts');
    }
    const graph = bind(db, p.projectId);
    receipt.edges = (proposal.facts || []).map(({ time, prior, ...fact }, i) =>
      graph.put({
        ...fact,
        knowledgeId: m.id,
        revision: m.revision,
        idempotencyKey: `${key}-${i}`,
      }),
    );
  };
}
module.exports = { enabled, prepare, commit, prompt };
