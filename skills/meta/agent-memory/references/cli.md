# Memory CLI contract

## Pi formation

On first project startup, the plugin initializes new workspaces and enables learning unless a saved choice exists. Set `CSL_MEMORY_ENABLED=0` before installation and startup to skip automatic setup, collection and embeddings. Use `/csl-settings` → Memory to disable project learning persistently.

Use `csl-agent-kit memory` with these positional commands and `--json`. Only `--workspace` and `--json` flags apply. Success returns `data` on stdout. Errors go to stderr with a nonzero exit. These commands do not purge history.

- `model show`, `model set provider/model`, `model reset` manage a local override shared across projects in the kit home. The fallback is the saved Pi default in the agent directory. Check the same `PI_CODING_AGENT_DIR` as the host. Selection does not verify credentials. A provider change can affect unsent jobs. Confirm it before changing configuration.
- `agent status` reports project identity, queue counts, recent jobs, pending reviews and worker heartbeat. `agent enable <projectId>` opts in a registered schema 2 workspace. Use Node 22.19+ with native SQLite and reload Pi after enabling. No existing branch history is backfilled on first use. `agent disable` fences further commits and pauses queued work. It cannot recall a request already sent. Restarting Pi with the workspace enabled wakes outstanding jobs.
- `agent show <jobId>` returns the disposition, exact proposals, evidence, baseline and write receipts. `agent approve <proposalDigest>` commits the displayed proposal with its original preconditions. `agent reject <proposalDigest>` rejects a waiting proposal. Retry interrupted approval with the same digest. A conflict needs fresh evidence and a new decision. Use `get` at the result revision to inspect a write. Undo an unwanted creation with `forget` in retract mode, or restore previous fields with `revise` against the current revision. Preview retraction first and follow the same authorization rules for recovery.
- `agent retry <jobId>` reschedules a failed or paused job. Check provider and workspace before retrying. Staged writes retain their original payloads and keys. A running Pi bridge or the next startup must wake the worker. Do not infer completion from a startup request or enqueue receipt.

The worker has two project-only read tools. It silently creates or reinforces eligible project records and directly stated user preferences. User preferences apply across projects. Other user changes, replacements and uncertain relationships stay out of automatic writes. Do not prompt for these during routine learning. Open `/memory-review` manually to inspect pending changes. Use D for the exact proposal. Existing waiting proposals do not receive retroactive approval. Queued text, proposal excerpts, and audit history are local plaintext. Filtering recognizes only some secret patterns. The provider receives eligible visible messages and any requested project evidence. Disable collection before sensitive work. Never infer consent from project initialization.

Run `csl-agent-kit memory <command> --input-file request.json --json`. Use `--input-file -` for stdin. The source checkout uses `node bin/csl-agent-kit.js memory`. Commands are non-interactive. Input must be one JSON object up to 1 MiB. `--workspace`, `--scope`, `--project`, `--query`, `--id`, `--name` and `--dry-run` are shortcuts. Do not repeat fields. Unknown fields fail.

Success returns `{ "apiVersion": 1, "ok": true, "data": {} }` on stdout and exits 0. Failure exits 1. With `--json`, stderr contains `{ "apiVersion": 1, "ok": false, "error": { "code": "INVALID_INPUT", "message": "..." } }`. Check `error.code`. Busy stores return `STORE_BUSY`. Unavailable SQLite returns `SQLITE_UNAVAILABLE`. Unknown schemas return `SCHEMA_UNSUPPORTED`. Do not assume a write succeeded after a timeout.

## Storage and init

Node 18+ uses the system `sqlite3` CLI (3.35+, JSON and FTS5) when the built-in `node:sqlite` adapter is unavailable. `CSL_MEMORY_SQLITE_CLI=1` selects the shell explicitly. Native SQLite can emit an experimental warning on some Node versions. Both use transactions and a five-second busy timeout. The database is `$CSL_AGENT_KIT_HOME/memory/memory.sqlite`, defaulting to `~/.csl-agent-kit/memory/memory.sqlite`. New directories and files use modes 0700 and 0600. OS user permissions protect the data. A project ID is an identifier, not an authorization credential.

Schema 1 is readable without migration. The first write or `init` upgrades it to schema 2 in a transaction. Upgrade all harnesses before writing because old binaries reject schema 2. No legacy Markdown content is imported. FTS is derived from content and applicability. Revisions keep snapshots. No model, service, sync or network is required.

```sh
csl-agent-kit memory init --workspace /path/to/project --name sample --json
csl-agent-kit memory retrieve --query "package manager" --json
csl-agent-kit memory get --scope user --id mem_ID --json
```

`init` creates or reads `.csl-agent-kit/memory.json` (schemaVersion 1, projectId, name) and registers the workspace without creating memories. Discovery uses the nearest identity within the Git root, or ancestors outside Git. Creation defaults to the Git root or supplied directory. Copies with the same ID share data. A new machine has no synced memories. Check project identity before copying to a fork. Reads do not update path mappings. A changed binding returns `PROJECT_MISMATCH`. Verify the identity before explicitly running `init` to rebind. For `PROJECT_NOT_INITIALIZED`, verify the intended project before creating an identity.

Except for scope-free `plan`, `init` and database-wide `maintenance`, omit `scope` for the current project, use `{"scope":{"kind":"user"}}` for user data, or supply a registered `{"scope":{"kind":"project","projectId":"prj_0195dff2-9c4a-7b21-a8e6-2c72f90b935a"}}`. Unknown project IDs return `PROJECT_NOT_FOUND`. IDs outside the selected scope return `NOT_FOUND` for record operations.

## plan

`plan` is pure. Pass `query`, `context`, or both. Supply the same input to `retrieve` to execute the plan within a single output budget. A bare query has no task intent. The lexical channel uses bounded terminology expansion. No model infers the intent for you.

```json
{
  "query":"SOP search",
  "context":{"intent":"performance","technologies":["SQLite","FTS5"],"modules":["sop"],"harnesses":["pi"]}
}
```

Use `feature`, `bugfix`, `performance`, `architecture`, `refactor`, `review`, `documentation`, `research` or `release`. `preferredKinds` affects ranking and can retain contextual matches when a direct result exists. Provide at least one searchable domain query, technology, scenario, module or topic. Up to six distinct lexical queries run in that order. Tags are normalized separately. A metadata pass matches any specific non-harness dimension even if absent from the stored prose. A harness mismatch excludes explicitly incompatible records when the caller supplies harnesses. Logical tags never grant scope access. A module mismatch alone does not exclude transferable knowledge.

With `context`, results report `matchedDimensions` and `intentMatch`. Hybrid search returns bodies within the combined budget. Other modes can use `metadata.summary` or a prefix up to 320 units for long bodies. When `summaryOnly` is true, read `get` for full content and original evidence. Raw BM25 scores from separate queries are not comparable. The engine combines per-query ranks and weighs intent, matched dimensions, verification and feedback. Metadata-only matches use `reason: "applicability"`.

## propose

Read-only evaluation. It returns a disposition, never a durable write or approval. Exclude credentials and private data before invoking any tool. For no lasting knowledge pass `{"event":"completion","assessment":{}}`. Provide `transient:true` or `sensitive:true` in the assessment without sending excluded text.

```json
{
  "event":"completion",
  "assessment":{"reusable":true,"durable":true,"useful":true,"costlyToRecover":true,"verified":true},
  "candidate":{
    "content":"Cap the filtered candidate set before computing costly per-row aggregates.",
    "basis":"observed",
    "sources":[{"type":"task","uri":"memory-measured-improvements"}],
    "metadata":{
      "kind":"experience",
      "summary":"Limit candidates before aggregation.",
      "confidence":"high",
      "details":{"problem":"Slow common queries","cause":"Early aggregation","solution":"Bound candidates first"},
      "appliesTo":{"technologies":["fts5","sqlite"],"modules":["memory"],"scenarios":["slow query"]}
    }
  }
}
```

Events are `completion`, `correction`, `decision`, `failure`, `preference` and `explicit`. The caller assesses the evidence and value. For ordinary candidates require reusable and durable knowledge plus usefulness or high rediscovery cost. Explicit requests and corrections waive the value threshold only. Skip transient, sensitive, unsupported, expired, low-confidence and unverified material. The CLI rejects common credential forms but cannot detect every secret. It cannot prove the caller's assertions.

| `data.action` | Next step |
|---|---|
| `skip` or `duplicate` | Stop. Check `reason`. No record was written. |
| `conflict` | Check `related` IDs and revisions. Resolve feedback, ambiguous overlaps, different values and missing correction targets with current evidence. |
| `create` or `reinforce` | When authorized, take `data.write.operation` and `data.write.input`, add a stable `idempotencyKey` to that input and submit it. Preserve scope and `expectedMatch`. Null expects no related active record. An ID and expected revision pin a merge. |
| `revise` or `supersede` | Read current and historical evidence, confirm the exact change and submit only the authorized operation. A stale precondition requires fresh evaluation. |

For a correction send `target` next to `candidate`, for example `{"action":"revise","id":"mem_ID","expectedRevision":2}`. Use `supersede` only for a distinct replacement. A correction without a target cannot create a new record. Revision replaces the supplied fields. Carry forward all applicable sources and metadata. `requiresConfirmation` is advisory. A user-level write always needs explicit authorization for the exact change and reason. The CLI cannot verify conversation consent. A human-approved operation must still satisfy its transaction preconditions.

### Knowledge fields

Use a single conclusion per `content`. Optional `metadata.summary` is at most 320 UTF-16 units. `confidence` is low, medium or high. `appliesTo` accepts `technologies`, `modules`, `topics`, `scenarios` and `harnesses`, each an array of one to eight nonempty tags up to 80 units. Values are normalized and deduplicated. Avoid volatile labels. Record verification time separately in `verifiedAt`.

`metadata.details` contains one or more fields from the matching row. Each is a string up to 1000 units. These fields are returned by `get`. Use plain content or tags for terms needed in search.

| Kind | Optional detail fields |
|---|---|
| preference | condition, exceptions |
| fact | context, verification |
| decision | context, rationale, alternatives, reconsiderWhen |
| experience | context, problem, cause, solution, outcome, failedAttempt |
| constraint | context, impact, releaseCondition |

## remember

```json
{
  "content":"Use pnpm for dependencies",
  "applicability":"Project setup",
  "basis":"observed",
  "sources":[{"type":"file","uri":"package.json","digest":"example"}],
  "metadata":{"kind":"fact","subject":"project","key":"package-manager","value":"pnpm"},
  "idempotencyKey":"setup:package-manager:1"
}
```

Content allows 16000 UTF-16 units, optional applicability 2000. Applicability is a hint, not an executable condition. `user-stated` and `observed` start active. `inferred` starts as a candidate. Supply 1–10 sources. Each has `type` (user, file, task, session or url), `uri` (2000), optional `digest` (200) and `excerpt` (2000). The service does not fetch sources, prove claims or execute excerpts.

Optional metadata includes `kind` (fact, experience, preference, decision or constraint), the complete string triple `subject`, `key`, `value` (500 each), `needsVerification` (boolean), and timestamp strings `verifiedAt`, `validFrom`, `validUntil` with a time zone. The start is inclusive and the end exclusive. For an explicit replacement on creation supply `metadata.supersedes` with `id` and `expectedRevision`. The old active record must be in scope. Replacements cannot be inferred or time-limited. Replacement archives the old revision history and changes its status to superseded atomically.

`data.memory` contains the record. `data.outcome` is `created`, `duplicate` or `merged`. Equal scope, content, applicability, metadata, basis and status identify a duplicate. Additional sources produce a revision. A merge above ten sources returns `SOURCE_LIMIT`. Resolve flagged records before merging (`REVIEW_NEEDED`). Conflicting active values under the same subject and key are flagged, never automatically overwritten.

All record writes require `idempotencyKey` (up to 200 units). Retry the identical operation in the same scope with that key. A changed request returns `IDEMPOTENCY_CONFLICT`. Replay returns the original result using the pinned revision or the legacy response. Use `get` for the current state.

## Multiple evidence questions

`plan` and `retrieve` accept `queries` together with a primary `query`. Use up to three additional strings. Each question must meet the single-query limits. Equivalent text after Unicode NFKC normalization, case folding and whitespace normalization counts once. `plan.questions` lists the distinct explicit questions. `plan.queries` still describes lexical expansion of the primary query. Supply the original input to `retrieve`.

```json
{"query":"production rollout approval gate","queries":["production rollback error threshold","production signing algorithm"],"context":{"intent":"release"},"includeUser":false}
```

Use `--input-file -` for JSON. Only `retrieve` accepts `fusion` with `queries`. The default `coverage` takes the first and second available ranks across the questions in turn, skips duplicate identities and fills the remaining positions by reciprocal rank fusion. Set `fusion` to `rrf` for global rank fusion alone. Each question contributes at most 20 candidates. Multiple questions use one shared response budget. The `questionIndexes` array identifies matching positions in `plan.questions`, starting at zero. A match is a candidate, not proof of coverage. Check the actual facts and warnings. Duplicate-only requests keep the original single-query output.

Multi-query retrieval supports `hybrid`, `fts5` and `vector`. Use a single question for `rerank`. When the embedding service lacks batch support, check `fallback` and update or restart the service before relying on semantic results. The CLI does not call a language model to generate questions.

## retrieve

The default is `hybrid`. Use `--search fts5|vector|hybrid|rerank` or the JSON `search` field to override it. Hybrid returns up to 15 full records without reranking. Its combined limits are 10000 UTF-16 content units and 40960 response bytes, including when it falls back. Check `truncated` and `contentTruncated`. Explicit non-hybrid modes retain limits of 3 records, 2000 units and 8192 bytes. Override individual limits in `budget`. Explicit `fts5` skips inference. `hybrid` combines lexical and vector ranks. `rerank` scores a larger candidate pool with a second model. These modes need Node 22.19+ with native SQLite, curl and a trusted local service. The default managed engine uses llama.cpp and Qwen3-Embedding-0.6B Q8_0. Installation or first use starts a verified background download on supported Unix systems. Pi initializes the project index after download. Set `CSL_MEMORY_EMBEDDING=0` to skip embeddings. For the Python alternative, set `CSL_MEMORY_PYTHON` to an absolute Python executable path and `CSL_MEMORY_EMBEDDING_DIR` to an absolute local Qwen3-Embedding-0.6B model directory. `CSL_MEMORY_IDLE_SECONDS` defaults to 300 (integer, 2–86400). `memory embedding status --json` reports the service mode, readiness, PID, model fingerprint, runtime versions and memory when available. It does not load the model or extend its lifetime. The first inference can block during startup. The managed service loads only the embedding model. An explicit `CSL_MEMORY_SOCKET` takes precedence and leaves startup and shutdown to the operator. Use an external service with reranker weights for `rerank`. Do not initiate additional downloads or change a service without authorization. Check `data.search` for the actual mode and `data.fallback` for degradation to FTS5. Scores have different scales by mode.

Only after authorization to process the selected scope locally, use `memory reindex --scope project --json` or `memory reindex --scope user --json`. This sends all active records in that scope to the local embedding service. Existing indexes also receive automatic updates after successful `remember`, `revise` and non-preview `forget` operations. A write processes at most 16 missing vectors in its own scope. It removes obsolete revisions even when the model is offline if the index is writable. The primary receipt is independent of index progress. Check stderr for pending work. Retrieval stays read-only and can fall back to FTS5. Use `includeUser:false` for a project-only index.

After an outage or contention, run `memory sync --scope project --json` for the affected project. For an authorized user index use `memory sync --scope user --json`. This requires an existing index. Inspect `updated`, `removed` and `skipped`. Repeat if concurrent changes left skipped revisions. After purge, confirm cleanup with `sync` if the automatic update was interrupted. Use `reindex` for a changed model or damaged index. Neither command grants permission to send data to another service.

```json
{"query":"package manager","includeUser":true,"budget":{"maxItems":15,"maxChars":10000,"maxOutputBytes":40960}}
```

Project searches include user memories unless `includeUser:false`. Only active, in-window records qualify. `includeFlagged:true` also admits current negative feedback with warnings and a ranking penalty. Inspect `warnings` before use. Retrieval includes source count, kind, ID, scope, revision, content, applicability, basis, status, feedback counts, score and match reason. Use `includeSources:true` to include source metadata and add `includeExcerpts:true` for excerpts. Prefer `get` for full evidence.

Search uses escaped FTS5 terms with BM25, Chinese bigrams, technical identifier variants and pair coverage for reordered Chinese terms. Use 1–64 terms, up to 1000 UTF-16 units, at least two consecutive characters per Han segment. Each pass considers up to 200 scoped candidates. Ranking accounts for match type, feedback and verification. Similar normalized identities are collapsed. Scores are lexical, not probabilities. No semantic or translation guarantee applies.

A `terminology` result uses a local engineering glossary. Short queries can match English variants or Chinese equivalents. All concepts must match. Unknown Chinese segments disable expansion. Prefer a precise identifier or the original wording on a miss. When the primary query has an unpenalized match, weaker context-only results require a preferred kind, multiple matching dimensions or a conflict warning. Outside hybrid mode, a stored summary can replace a body longer than the content budget. Follow `summaryOnly` with `get` for details.

A verified match can suppress a `needsVerification` alternative with the same scope, basis, conditions, kind and structured subject/key or comparable numeric label. This heuristic does not establish that the alternative is obsolete. Use `includeFlagged:true` to inspect alternatives. Conflicts remain eligible. Search never updates the records.

The example shows defaults. Maximums are 50 items, 100000 UTF-16 content units and 1048576 UTF-8 bytes including the compact JSON envelope and newline. An envelope that cannot fit returns `BUDGET_TOO_SMALL`. Check `data.truncated` and `item.contentTruncated` before interpreting empty or partial output. An ordinary miss returns an empty `items` array.

## get

Supply `id`. Optional `revision` selects a historical snapshot, including retracted or superseded history. `history:true` includes descending snapshots including the current version. `historyLimit` defaults to 20, maximum 100. Pass `nextBeforeRevision` as `beforeRevision` to continue.

## revise

Supply `id`, `expectedRevision`, `idempotencyKey`, full content, basis and sources. Omitted applicability is cleared. Omitted metadata is retained. Provide a replacement metadata object to change or clear it. Optional status is candidate, active, superseded or retracted. Inferred records cannot become active. The default status follows the basis. Scope and ID cannot change. For all versioned writes, refresh after `REVISION_CONFLICT` and reassess before retrying.

## feedback

Supply `id`, `expectedRevision`, `idempotencyKey`, `kind` (useful, outdated or incorrect) and optional `comment` (2000). Useful votes have a bounded ranking effect. Negative votes exclude that version from ordinary retrieval. Feedback never edits content or deletes history. New revisions have independent votes.

## inspect

Use `{"maintenance":true}` to list candidates, conflicts, verification flags and current negative feedback in the selected scope. Use `limit` (1–100, default 20) and `before` with `nextBefore` for paging. `id` selects a record and includes recent feedback history. Optional `sourceDigests` with an ID takes up to ten `{ "uri":"package.json", "digest":"..." }` objects. The caller computes these digests. Results are current, changed or unknown and do not mutate the record. Inspect also returns schema version and registered project locations. A missing match returns no items.

## maintenance

Without an ID, `inspect` includes scoped record, content byte, candidate, revision and feedback counts. For database-wide maintenance, require explicit authorization for all scopes. Preview with `{"action":"rebuild","allScopes":true,"dryRun":true}`. Use `rebuild` for the derived FTS index or `compact` for SQLite VACUUM. Only explicit `dryRun:false` executes. These operations can block writers and require disk space. They do not expire requests, remove history or promise forensic erasure.

## forget

Supply `id`, `expectedRevision`, `reason` (2000), and `mode` (`retract` or `purge`). Preview with `dryRun:true` or `--dry-run` without reserving a key. Actual writes require `idempotencyKey`. Retraction increments revision and keeps history. Purge removes current data, revisions, attributes, feedback and logical FTS entries, and replaces prior replay responses with `MEMORY_PURGED` tombstones. Keys and request hashes remain. New keys can create new records. Never repeat sensitive content in the reason. Purge does not erase backups, client copies or physical page remnants.
