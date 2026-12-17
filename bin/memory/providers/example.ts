import { assertProvider, ProviderError } from './index';
import type { Request, VectorHit, TraversalResult } from './index';

// Inject trusted local adapters. The caller must validate each candidate against
// the current SQLite record before any content enters the agent's context.
export async function vectorCandidates(adapter: unknown, context: Request,
  model: string, vector: readonly number[]): Promise<readonly VectorHit[]> {
  if (adapter == null) return [];
  assertProvider('vector', adapter);
  const caps = adapter.capabilities();
  if (caps.model !== model || vector.length !== caps.dimensions || !vector.every(Number.isFinite)) {
    throw new ProviderError('INVALID_REQUEST', 'Check the embedding model and vector');
  }
  return adapter.search({ ...context, model, vector, limit: Math.min(20, caps.maxResults) });
}

export async function graphCandidates(adapter: unknown, context: Request,
  node: string): Promise<TraversalResult> {
  if (adapter == null) return { nodes: [], edges: [], truncated: false };
  assertProvider('graph', adapter);
  const caps = adapter.capabilities();
  return adapter.traverse({ ...context, start: [node], direction: 'out',
    maxDepth: Math.min(2, caps.maxDepth), limit: Math.min(20, caps.maxResults) });
}
