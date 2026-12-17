'use strict';
// Test-only projection of archived v2 output. No change to candidate semantics or production decoding.
module.exports = (raw) => {
  if (raw.version !== 'formation_v2') throw Error('Expected archived formation_v2');
  const copy = structuredClone(raw);
  copy.version = 'formation_v3';
  for (const item of copy.candidates) for (const f of item.facts) {
    f.sourceType = null;
    f.targetType = null;
  }
  return copy;
};
