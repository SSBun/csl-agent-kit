'use strict';
// Immutable, single-project research snapshot. No production writes or global state.
const { rank, pack } = require('../memory/retrieval');
const dimensions = new Set([
  'modules',
  'topics',
  'scenarios',
  'technologies',
  'harnesses',
]);
function build(rows, mode, project) {
  if (!project || !['properties', 'nodes', 'mixed'].includes(mode))
    throw Error('Invalid graph');
  const values = [],
    ids = new Map(),
    records = [];
  function intern(field, value) {
    const key = JSON.stringify([field, value]);
    if (!ids.has(key)) {
      ids.set(key, values.length);
      values.push([field, value]);
    }
    return ids.get(key);
  }
  for (const row of rows) {
    if (row.project_id !== project || row.scope !== 'project')
      throw Error('Wrong project');
    const props = {},
      links = [];
    function visit(value, path) {
      const entity =
        path[0] === 'appliesTo' && dimensions.has(path[1]) && path.length === 3;
      if (
        (entity && mode !== 'properties') ||
        (mode === 'nodes' && (value === null || typeof value !== 'object'))
      ) {
        links.push([
          path,
          intern(
            entity
              ? path[1]
              : JSON.stringify(path.filter((k) => typeof k === 'string')),
            value,
          ),
        ]);
        return;
      }
      if (
        value &&
        typeof value === 'object' &&
        Object.keys(value).length &&
        mode === 'nodes'
      ) {
        if (Array.isArray(value))
          value.forEach((v, i) => visit(v, [...path, i]));
        else for (const [k, v] of Object.entries(value)) visit(v, [...path, k]);
      } else if (
        mode === 'mixed' &&
        path[0] === 'appliesTo' &&
        value &&
        typeof value === 'object' &&
        Object.keys(value).length
      ) {
        if (Array.isArray(value))
          value.forEach((v, i) => visit(v, [...path, i]));
        else for (const [k, v] of Object.entries(value)) visit(v, [...path, k]);
      } else assign(props, path, value);
    }
    for (const [k, v] of Object.entries(JSON.parse(row.metadata)))
      visit(v, [k]);
    records.push({ id: row.id, revision: row.revision, props, links });
  }
  return JSON.stringify({ version: 1, mode, project, values, records });
}
function assign(root, path, value) {
  for (const [i, key] of path.entries()) {
    if (['__proto__', 'constructor', 'prototype'].includes(key))
      throw Error('Unsafe property');
    if (i === path.length - 1) root[key] = value;
    else root = root[key] ??= typeof path[i + 1] === 'number' ? [] : {};
  }
}
function open(serialized, project) {
  const graph = JSON.parse(serialized);
  if (!project || graph.project !== project || graph.version !== 1)
    throw Error('Invalid graph scope');
  const records = new Map(graph.records.map((r) => [r.id, r]));
  if (records.size !== graph.records.length) throw Error('Duplicate memory');
  function metadata(id, revision) {
    const record = records.get(id);
    if (!record || record.revision !== revision)
      throw Error('Missing or stale graph');
    const props = structuredClone(record.props);
    for (const [path, key] of record.links)
      assign(props, path, graph.values[key][1]);
    return JSON.stringify(props);
  }
  // Call only on a private, immutable snapshot. Missing rows must never silently relax eligibility.
  function mount(db) {
    db.function(
      'graph_metadata',
      { deterministic: true },
      (id, revision, scope, pid) => {
        if (scope !== 'project' || pid !== project)
          throw Error('Wrong project');
        return metadata(id, revision);
      },
    );
    db.exec(
      'CREATE TEMP VIEW memory_attributes AS SELECT id memory_id, graph_metadata(id,revision,scope,project_id) metadata FROM main.memories',
    );
  }
  function expand(result, store, input, context, depth) {
    if (
      ![1, 2].includes(depth) ||
      graph.mode === 'properties' ||
      result.search !== 'hybrid'
    )
      throw Error('Invalid expansion');
    const refs = graph.records.map(({ id, revision }) => ({
      id,
      revision,
      score: 0,
    }));
    // Reuse the core visibility and revision checks before creating any traversable paths.
    const filter = `m.scope='project' AND m.project_id=CAST(X'${Buffer.from(project).toString('hex')}' AS TEXT)`;
    const candidates = rank(store, input, [], filter, context, refs);
    if (candidates.truncated)
      throw Error('Experimental expansion exceeds rank limit');
    const visible = new Map(candidates.items.map((item) => [item.id, item]));
    const adjacency = new Map(),
      keys = new Map();
    for (const id of visible.keys()) {
      const tags = records
        .get(id)
        .links.map(([, k]) => k)
        .filter((k) => dimensions.has(graph.values[k][0]));
      keys.set(id, tags);
      for (const k of tags) {
        if (!adjacency.has(k)) adjacency.set(k, []);
        adjacency.get(k).push(id);
      }
    }
    const keep = result.items.slice(0, 5),
      seen = new Set(keep.map((x) => x.id)),
      added = [];
    let frontier = keep.slice(0, 3).map((x) => x.id);
    for (let i = 0; i < depth && added.length < 6; i++) {
      const next = [];
      for (const seed of frontier)
        for (const k of keys.get(seed) || []) {
          const neighbors = adjacency.get(k);
          if (neighbors.length > 8) continue;
          for (const id of neighbors) {
            if (seen.has(id) || added.length >= 6) continue;
            seen.add(id);
            next.push(id);
            const { score, ...item } = visible.get(id);
            added.push({
              ...item,
              reason: 'graph',
              via: seed,
              dimension: graph.values[k][0],
            });
          }
        }
      frontier = next;
    }
    const items = [
      ...keep,
      ...added,
      ...result.items.filter((x) => !seen.has(x.id)),
    ];
    return pack({ ...result, items }, 15, 10000, 40960);
  }
  return { metadata, mount, expand };
}
module.exports = { build, open };
