'use strict';

const ERROR_CODES = Object.freeze([
  'INVALID_REQUEST', 'INVALID_PROVIDER', 'SCOPE_MISMATCH', 'VERSION_MISMATCH',
  'IDEMPOTENCY_CONFLICT', 'UNAVAILABLE', 'TIMEOUT', 'ABORTED',
]);

class ProviderError extends Error {
  constructor(code, message) {
    if (!ERROR_CODES.includes(code)) throw new TypeError('Unknown provider error code');
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.retryable = code === 'UNAVAILABLE' || code === 'TIMEOUT';
  }
}

const positive = n => Number.isSafeInteger(n) && n > 0;

// Validate the synchronous contract only. This never calls a backend operation.
function assertProvider(kind, candidate) {
  const invalid = message => { throw new ProviderError('INVALID_PROVIDER', message); };
  if (kind !== 'vector' && kind !== 'graph') invalid('Unknown provider kind');
  const methods = kind === 'vector' ? ['upsert', 'search'] : ['upsertNodes', 'upsertEdges', 'traverse'];
  for (const key of ['capabilities', 'health', 'remove', 'rebuild', ...methods]) {
    if (typeof candidate?.[key] !== 'function') invalid(`Missing method ${key}`);
  }
  const caps = candidate.capabilities();
  if (caps?.apiVersion !== 1 || caps.kind !== kind || !positive(caps.maxBatch) || !positive(caps.maxResults)) {
    invalid('Invalid provider capabilities');
  }
  if (kind === 'graph' && !positive(caps.maxDepth)) invalid('Invalid traversal depth');
  if (kind === 'vector' && (!positive(caps.dimensions) || typeof caps.model !== 'string' ||
      !caps.model.trim() || !['cosine', 'dot', 'euclidean'].includes(caps.metric))) {
    invalid('Invalid vector capabilities');
  }
}

module.exports = { ERROR_CODES, ProviderError, assertProvider };
