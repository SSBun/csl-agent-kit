# Record Contract

Use the shared task CLI, never another parser or state writer. The canonical file wins over its index. Target paths are `.csl-agent-kit/tasks/tasks/<id>.md` and `.csl-agent-kit/tasks/tasks.md`; the index contains only title, status, and a relative task link, newest first. Use the runtime's active root. Ordinary work never migrates, dual-writes, or manually relocates records; explicit cutover belongs to `agent-migration` under its [storage contract](../../agent-migration/references/storage.md).

Only modify the owning record and its exact index entry. Do not hand-edit status, generated metadata, associations, or index lines. After direct edits to substantive sections or an active ledger, run `sync <id>` and `check <id>`. Reopen Completed work before specification edits. `sync` marks assessment Stale, clears Verification and Skipped, and changes Passed/Approved to Required; required review obligations survive.

The CLI maintains `# Title` and a two-column Field/Value metadata table. Status and Kind are separate rows; Parent and Artifacts appear when applicable. Existing metadata remains readable without bulk conversion. Canonical record headings start at column zero; nested or indented headings are content.

## Sections

| Section | Content and owner |
| --- | --- |
| Scope | Material included/excluded outcomes; add only when the boundary matters. |
| Target | The only checkbox list; stable unique `T1`, `T2`, ... IDs and observable acceptance conditions. No commands, implementation steps, or review state. Never check manually; use `result`. |
| Plan | Ordered current result nodes, dependencies, and next actions, without checkboxes. Do not prescribe algorithms or file structure unless required by the user. |
| Decisions | Settled choices and constraints; no interview transcript. |
| Execution Log | Significant factual events under the contract below. |
| Topic | CLI-owned `task-topic/v1` binding; use `topic attach`, `detach`, or `adopt`. Read `task-topic` for revision and association rules. |
| Task Summary | Actual task-owned component changes, under the contract below. |
| Self Assessment | The three evidence-based rows defined in [Self Assessment](self-assessment.md). |
| Result | One current observed evidence line per Target, written through `result`. |
| Review Assessment | CLI-owned `task-review-assessment/v1`; never hand-edit or merge into the finding ledger. |
| Review / Review Reports | Temporary finding ledger and persistent per-pass feedback index; read [Owner Review Loop](review-loop.md) when required. |
| Verification | CLI-owned final check observation, written through `verify`. |
| Block | Only while Blocked: exact Reason and observable Unblock when. Add before `status <id> blocked`; recheck the condition before resume. |

## Execution Log

Create one `## Execution Log` once a meaningful event occurs. Append chronological entries with stable increasing ordinals, such as `### 001 — Scope decision`. Use short factual paragraphs, not per-entry forms or checkboxes.

- Append promptly when a significant finding, decision, stage result, direction change, or blocker becomes established. Save it before dependent work, changing stages, sending progress, delegation, handoff, or controlled pause. Merge facts from one continuous operation when useful.
- State what was established, attempted, completed, or verified, its relevant scope and rationale, and any unfinished or unknown outcome. An attempt is not success. Leave next actions in Plan; do not duplicate full Result evidence or tool logs.
- Do not log routine reads, unchanged checks, or every command. Record failure to save; do not claim persistence. Save missing material facts before resuming dependent work.
- Preserve history. Correct or supersede an entry by appending a reference to its ordinal. Keep current Scope, Target, Decisions, and Plan consistent; a log cannot amend requirements or grant authorization.
- Record user-visible decision summaries, never private reasoning, role transcripts, secrets, or full logs. Unexpected interruption may leave a gap; absence of an entry does not prove an action did not happen.
- On resume, reconcile the full log with current Plan, Decisions, Target, Result, Block, artifacts, and relevant external state. The last entry is not current-state proof, permission, a resume cursor, or a completion claim. Check unknown external outcomes before retries. Missing logs remain valid in untouched historical records.

Log edits participate in the task fingerprint. Run `sync` and `check`; there is no append-only exemption. Finish the log before assessment and freeze it during review and final verification. Later edits require refreshed affected evidence and gates. Keep review feedback and terminal observations in their own sections.

Use `show <id>` without `--json`, or read the canonical file, for the full log. JSON `recovery` reads legacy Plan bullets/Block facts; `resumeContext` is a saved pause checkpoint. Neither projection proves current progress. Do not recreate the former recovery bullets or backfill untouched history.

## Task Summary

Before self-check and assessment, write exactly one `## Task Summary`. Use one short paragraph per changed component, led by its bold component name, a component-root directory link, and the concrete change. Use the highest directory that still identifies that component; a standalone root file may link directly. Qualify project names across repositories.

Include only actual task-owned changes, not inspected files, proposals, or unrelated existing changes. Use no subheadings, checkboxes, or fixed fields; do not duplicate Targets, Plan, Result, or Verification. With no component changes, state that fact in one sentence. Lifecycle-only writes are not component changes.

Refresh the same summary on resume/reopen. `sync` and `check` after edits; never append a summary after final verification without renewing affected evidence and gates. Queue parents summarize only parent-owned integration changes, never child-owned changes.
