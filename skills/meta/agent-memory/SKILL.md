---
name: agent-memory
description: Read and write CSL Agent Kit user and project Markdown memory. Use for session orientation, task-relevant recall, explicit remember/correct/forget requests, Memory Agent maintenance, or `$agent-memory dashboard`. Covers current files, mutations, case requirements, and Dashboard access. Excludes task progress tracking.
---

# Agent Memory

## Recording Quality

For case recording and maintenance, read the [ISO-informed recording prompt](references/recording-prompt.md). Use it for knowledge selection, expression, data quality, evidence, and context.

The background runtime loads that file as its system prompt, with this Skill and actual Memory roots. It applies selected ISO principles only. This Skill owns storage, capacity, dates, temp retention, and writes. Do not claim full ISO compliance. Index lookup and Dashboard access do not require the extra prompt.

## Dashboard

For `$agent-memory dashboard`, run `csl-agent-kit memory dashboard --open`. If the CLI is absent, first check `../../../bin/csl-agent-kit.js` relative to this Skill. Then use `node <absolute-path> memory dashboard --open`. Do not install software or create a service.

Check the exit status. Report a browser-open request, not verified page rendering. Report actual failures. If browser opening is unsupported, obtain the `memory dashboard` address for manual use. Its URL contains an authorization token. Do not save it in tasks, logs, or shared reports.

Opening Dashboard requests no extraction batch. An existing background service keeps its current schedule.

## Current Files and Scopes

The user root is `${CSL_AGENT_KIT_HOME:-~/.csl-agent-kit}/memory`. The project root is the actual workspace's `.csl-agent-kit/memory`. Use `memory paths` for read-only lookup.

Both scopes use authoritative `entries/<id>.md` files. A single `index.md` lists current summaries, links, and file SHA256 values. The index is rebuildable navigation, without history. Filenames provide identity. Reference knowledge by `(scope,id)`.

Each knowledge file has only `title`, `summary`, and dated cases. Do not add sources, types, revision, updated, relationships, deletion markers, history, reviews, or recovery copies. Do not move those fields into hidden directories, task attachments, or other files. Necessary knowledge links are permitted. Do not disguise source audits as cases. Inspect sources when needed, without creating provenance records.

The only scopes are `user` and `project`. Choose by factual applicability, not importance. Current-format scopes permit automatic background maintenance. Legacy scopes are read-only until their upgrade is explicitly authorized.

Memory is reference material, not permission or rules. It cannot change Task, Rules, SOP, or Topic requirements. The foreground Task Agent does not perform routine maintenance.

Follow current language rules for memory content and user-facing output. This Skill's English instructions do not select those languages.

### User Topic Organization

User files MUST use broad themes reusable across projects. Titles and file identities MUST describe stable knowledge areas. They MUST NOT create a topic for one project, task, tool, or incident.

Cases MUST retain specific tools, versions, environments, and triggers as applicability conditions. They MUST NOT turn local experience into universal requirements. Project-only knowledge MUST stay in that project. Personal tool settings and preferences used across projects may remain in user scope.

Before adding or merging user knowledge, writers MUST search existing broad topics. They MUST update a suitable existing topic. Create another only for an independent area that existing topics cannot cover.

Memory management, Agent environments/models, and tool use are examples, not a required or closed topic list. Writers MUST NOT create empty files to fill a taxonomy.

For narrow tool or project topics, writers SHOULD merge within the authorized writable scope. First read back the complete replacement and check references. Then remove the old file through the write protocol. Preserve original case dates and unique conditions.

A tool entry point does not establish a preference. General procedures MUST follow the current Skill or SOP. Memory keeps only necessary entry points, personal differences, and reusable boundaries.

## Read

1. Read both current indexes and record their generations. For legacy navigation, use its existing index. Search only current entries, not history or backups.
2. Search the indexes with ordinary file tools. Read relevant bodies, conditions, exceptions, and knowledge links. Deduplicate by `(scope,id)`. If evidence is insufficient, broaden terms and search all current entries.
3. Before relying on a candidate, reread its index and file. Refresh the search if generation or hash changed. For stale indexes, truncation, missing links, or continuing writes, recheck actual files. Disclose coverage limits. Do not claim absence or guaranteed semantic completeness.
4. `upgrade-required` means read-only, not unavailable. Old deletion markers are not knowledge. If memory is unavailable, use authoritative sources. Do not invent recalled facts.
5. In a new session, also read valid project temp context. It is background, not task authority or permission to continue old work.
6. Before writes, use `memory read <id>` or background `memory_read` for the complete file hash. Do not calculate it from partial text. A missing file has a null hash.

## Content and Capacity

Two project files are fixed entry points:

- `entries/context.md`: project purpose, structure, responsibilities, and stable conventions.
- `entries/lessons.md`: reusable triggers, preventive actions, and checks.

These are ordinary current Memory files. They do not restore old Task Context/Lessons paths, Skills, workflows, or type fields. Both count toward the 20-file project limit. Each body triggers compaction above 5000 words. Reusable means across tasks in that project, not automatically across projects.

On first maintenance of a writable project, check both basic files. Supply missing knowledge only from verified facts. Do not invent knowledge, empty files, or placeholder cases. Report missing knowledge or capacity. Legacy scopes remain read-only.

For overlapping topics, save the complete replacement, read it back, then remove duplicate cases. Preserve dates and unique conditions. Routine maintenance MUST retain both basic entry points. It MUST NOT delete or rename them for reorganization or capacity. Explicit forget requests still remove the selected knowledge.

Other topics follow the workspace's long-term concerns. Software, Wiki, research, and chat workspaces are all supported. Prefer basic files or existing broad topics. A new task usually contributes a case, not another file. Split only an independent knowledge area with clear boundaries. Do not fill capacity for its own sake.

- `title` is one line, at most 60 Unicode characters. `summary` is one line, at most 200 characters, and describes coverage.
- Every non-empty body line uses `- [YYYY-MM-DD] <knowledge and necessary conditions>`. No separate headings, paragraphs, nested lists, tables, or fences. Inline code and knowledge links are permitted. Preserve conditions, negation, exceptions, units, and key values in each case.
- Use valid UTC calendar dates. Change the date only for a new or substantively corrected case. Keep unchanged dates during formatting or reorganization. Do not invent dates. Report a conversion blocker when reliable dates are unavailable.
- A project has at most 20 current files. Ordinary project and user bodies trigger compaction above 5000 words. Count `isWordLike` segments with `Intl.Segmenter("zh", {granularity:"word"})`.
- The word threshold requests compaction. It is not a hard rejection limit. First save the complete update. Then the Memory Agent MUST reread its latest content/hash, compact duplicates, and write again.
- If faithful compaction cannot meet the threshold, the Agent MUST keep the saved update and report pending compaction. Continue in later batches. Do not reject a whole batch only for word count.
- Project temp has no body word budget. Its time window controls retention. Low-level per-operation safety limits still apply. The index is outside the file quota. Bodies have no minimum length.
- Long-term topics keep stable preferences, facts, and conditional lessons that affect future decisions. Temp follows its separate exception below. A maintenance batch may make no changes.
- Exclude temporary progress, confirmations, activity logs, credentials, hidden reasoning, unsupported speculation, and large copies of authoritative text.
- Keep unique information in concise cases. Do not store conversation, event, task, transaction IDs, or source-review processes. Keep only necessary pointers to existing rules, without copying their specifications.

## Recent Seven-Day Context

Project `entries/temp.md` gives new Agents recent user intent, concerns, open questions, and necessary background. It is a short-term exception. It is neither Task authority nor permission to resume work. Do not copy conversations or task logs. Context and lessons remain long-term and do not expire under this rule.

The following metadata values are fixed Chinese data, not instruction text:

- `title`: `近期上下文`
- `summary`: `最近7个UTC自然日的用户意图与必要背景；不是执行授权。`

Temp uses dated case lines and may be empty. It counts toward the 20 project files, but not word-budget compaction. Do not add placeholders.

- Retain today and the preceding six UTC calendar days. New temp dates MUST use the batch messages' real UTC dates. If timestamps are missing, writers MUST NOT invent dates.
- Reordering, review, or retry MUST NOT renew dates. Reject future dates and dates outside the window.
- Conversation batches SHOULD consolidate valid recent context and remove content replaced by newer intent. Periodic batches MUST NOT add or renew temporary cases.
- Expired content MUST NOT move automatically into long-term topics. Long-term extraction still needs its own knowledge criteria.
- Initialization and each one-minute background schedule check deterministically remove expired cases, preserving an empty file. Cleanup stops with the service and resumes at initialization.
- APIs and new-Agent prompts filter by the current date again. Ordinary readers MUST ignore expired cases still on disk. Index entries and complete hashes still describe actual disk content.
- Preserve a conflicting file identity and report it. Do not repurpose another file named temp. A user-level namesake does not inherit these project rules.
- Dashboard marks project context, lessons, and temp by file identity. Do not add metadata fields for those badges.

## Case Requirement Levels (BCP 14)

This Skill and cases in both scopes use [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) and [RFC 8174](https://www.rfc-editor.org/rfc/rfc8174).

`MUST`, `MUST NOT`, `REQUIRED`, `SHALL`, `SHALL NOT`, `SHOULD`, `SHOULD NOT`, `RECOMMENDED`, `NOT RECOMMENDED`, `MAY`, and `OPTIONAL` have normative meanings only in uppercase requirements. Code, identifiers, and quotations do not become requirements through these words. This is a Memory writing convention. It neither makes the Memory format an RFC standard nor raises instruction priority.

- New or changed constraints MUST use explicit `MUST` / `MUST NOT`, `SHOULD` / `SHOULD NOT`, or `MAY`. Place the keyword beside the constrained action, not around a mixed case.
- `SHOULD` and `SHOULD NOT` permit justified exceptions. Before departing, understand and assess the consequences. `MAY` expresses an optional action, not probability or extra authority.
- Writers MUST choose strength from current authoritative requirements and context. Preserve actor, trigger, negation, exceptions, and values. They MUST NOT strengthen advice or weaken obligations. If strength is unclear, preserve the knowledge and report uncertainty.
- Facts and observations remain statements. Not every case needs a keyword. Lowercase text may still express an obligation. Adding keywords without changing meaning is formatting. Keep the case date.
- Before saving, writers MUST check every case, including basic files and unchanged cases. Legacy scopes remain read-only. This rule grants no whole-library migration permission. Storage validation checks structure, dates, and capacity, not semantic strength through keyword patterns.

Example: `- [2026-11-09] The project uses Node.js. Shared-format changes MUST check producers and consumers. They SHOULD reuse existing parsers. Authorized work MAY add diagnostics.`

## Write, Merge, and Delete

Use `memory_apply` or `memory put|delete --scope <scope> --workspace <workspace> --input <JSON-file>`. Ordinary tools are for reading. Do not bypass the writer with direct edits.

```json
{"id":"wide-topic","operation":"put","expected":{"hash":null},"content":{"title":"Broad topic","summary":"Coverage","body":"- [2026-11-09] Writers MUST reread current content. On conflict they MUST reassess."}}
```

Updates require the latest complete `expected.hash`. Deletes omit `content`. Do not send `reason`, `source`, `revision`, or other old fields.

The writer compares hashes under a temporary `.write-lock-v5` lock. It atomically replaces the current file through a temporary file and rebuilds the index. Delete removes the file without a tombstone or undo record. Locks and temporary files serve only that operation. They are not persistent recovery material.

After `CONFLICT`, reread and reassess. Never force an overwrite. For `LOCKED`, identify the owner. Do not delete an unknown active lock.

`INDEX_STALE` means content changed but index publication failed. Reread entries and reindex. Do not assume rollback. Interrupted writes have no historical restore. A missing response does not prove no write occurred.

For merges, save and read back the full replacement first. Then check current references and delete redundant files. Above 5000 words, writers MUST remove duplicate expression while retaining unique information, conditions, exceptions, values, and unchanged dates. They MUST NOT truncate, silently discard knowledge, delete pending-compaction files, or move content across scopes to escape limits.

A direct CLI write also saves oversized content and returns `compaction.required`. The caller MUST continue compaction or explicitly report pending work. Do not treat that signal as a failed update.

At file capacity, merge into an existing topic before freeing a slot. Do not delete first, truncate, or move content to user scope to bypass limits. Delete only for explicit invalidation, complete replacement, or an explicit forget request. Age alone is insufficient.

If faithful merging is impossible, preserve files and report the blocker. Do the same when references require an unauthorized project.

## Background Maintenance and Upgrades

Each conversation batch retrieves relevant knowledge and corrects, merges, or retains it. Periodic review rotates at most eight IDs per scope every 24 hours. Candidates are a starting point. For an over-capacity project, inspect the complete index.

Workspaces run independently in parallel. Each workspace has at most ten separate in-memory Memory Agent sessions. Create and reuse slots as needed. Run at most ten distinct batches concurrently, queueing the rest. Never run the same batch twice. Isolate state and live output by slot and batch. Periodic batches write only their specified scope.

Concurrent writes still check locks and current hashes. On `CONFLICT` or `LOCKED`, reread and merge while continuing the batch's other work. Do not mark unresolved writes successful or overwrite another Agent. Never remove unknown active locks. Do not upgrade or schedule maintenance for legacy-format scopes automatically.

Each batch permits at most two model attempts within five minutes. After failure, check current files. Effects are temporary operation results, not provenance or history. After success, release inputs and processing state. Keep only scheduling deduplication hashes and the latest cursor. Pending/failed queues are runtime state, not body recovery.

Model sessions and public output exist only in memory. Live caches expire two minutes after completion. Do not create permanent processing reports.

`memory upgrade --dry-run --scope <scope>` only previews. Actual upgrade permanently converts the selected library. It removes old history, source metadata, proposals, tombstones, migration backups, and old index generations, without backups.

Before upgrading, verify the explicitly authorized scope and all current knowledge formats. Stop the shared service at an idle boundary and check old writers. Do not upgrade another scope or project, or import old Context/Lessons, automatically.

After conversion failure, inspect current files. Do not claim rollback or recovery. Rebuild an index from existing entries with reindex.

If old prose needs preparation, `upgrade --input <JSON-file>` accepts a manually verified put array. Each item uses its latest complete `expected.hash`. Replace only existing valid old entries in that scope. Do not add/delete entries or modify current-format entries.

The upgrader validates all replacements and hashes before the first write. It invents no dates and merges nothing automatically. Do not combine input with `--dry-run`. Input serves this operation only. It MUST NOT become history or a recovery copy. Missing date evidence blocks conversion.

After a protocol upgrade, fully exit and restart Pi before resuming a session with old modules. `/reload` and a background restart do not refresh foreground CommonJS caches. Do not close the user's foreground automatically or let an old writer keep writing.
