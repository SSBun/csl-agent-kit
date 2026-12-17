export type Scope = {kind: 'user'} | {kind: 'project'; projectId: string};
export interface MemoryRef { id: string; revision: number }
export interface Request {
  scope: Scope;
  indexVersion: string;
  timeoutMs: number;
  signal?: { readonly aborted: boolean; addEventListener(type: 'abort', fn: () => void): void; removeEventListener(type: 'abort', fn: () => void): void };
}
export interface Mutation extends Request { idempotencyKey: string }
export interface VectorRecord extends MemoryRef { vector: readonly number[] }
export interface VectorUpsert extends Mutation { model: string; records: readonly VectorRecord[] }
export interface VectorSearchRequest extends Request { model: string; vector: readonly number[]; limit: number }
export interface VectorHit extends MemoryRef { score: number }
export interface GraphNode { id: string; type: string; source: MemoryRef }
export interface GraphEdge { id: string; from: string; to: string; relation: string; source: MemoryRef }
export interface NodeUpsert extends Mutation { nodes: readonly GraphNode[] }
export interface EdgeUpsert extends Mutation { edges: readonly GraphEdge[] }
export interface TraversalRequest extends Request {
  start: readonly string[];
  direction: 'in' | 'out' | 'both';
  relations?: readonly string[];
  maxDepth: number;
  limit: number;
}
export interface TraversalResult { nodes: readonly GraphNode[]; edges: readonly GraphEdge[]; truncated: boolean }
export interface RemoveRequest extends Mutation { through: readonly MemoryRef[] }
export interface RebuildRequest extends Mutation { previousVersion: string; phase: 'begin' | 'publish' | 'abort' }
export interface Capabilities { apiVersion: 1; kind: 'vector' | 'graph'; maxBatch: number; maxResults: number }
export interface VectorCapabilities extends Capabilities { kind: 'vector'; dimensions: number; model: string; metric: 'cosine' | 'dot' | 'euclidean' }
export interface GraphCapabilities extends Capabilities { kind: 'graph'; maxDepth: number }
export interface ProviderHealth { state: 'ready' | 'degraded' | 'unavailable'; indexVersion: string }
export interface Provider<C extends Capabilities> {
  capabilities(): C;
  health(request: Request): Promise<ProviderHealth>;
  remove(request: RemoveRequest): Promise<void>;
  rebuild(request: RebuildRequest): Promise<void>;
}
export interface VectorProvider extends Provider<VectorCapabilities> {
  upsert(request: VectorUpsert): Promise<void>;
  search(request: VectorSearchRequest): Promise<readonly VectorHit[]>;
}
export interface GraphProvider extends Provider<GraphCapabilities> {
  upsertNodes(request: NodeUpsert): Promise<void>;
  upsertEdges(request: EdgeUpsert): Promise<void>;
  traverse(request: TraversalRequest): Promise<TraversalResult>;
}
export type ErrorCode = 'INVALID_REQUEST' | 'INVALID_PROVIDER' | 'SCOPE_MISMATCH' | 'VERSION_MISMATCH' | 'IDEMPOTENCY_CONFLICT' | 'UNAVAILABLE' | 'TIMEOUT' | 'ABORTED';
export const ERROR_CODES: readonly ErrorCode[];
export class ProviderError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  constructor(code: ErrorCode, message: string);
}
export function assertProvider(kind: 'vector', candidate: unknown): asserts candidate is VectorProvider;
export function assertProvider(kind: 'graph', candidate: unknown): asserts candidate is GraphProvider;
