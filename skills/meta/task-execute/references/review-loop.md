# Owner Review Loop

The interaction owner handles classification, remediation, ledger, persistence, and final state. `task-review` performs one read-only pass. Read [Review Grading](../../task-core-lib/shared/protocols/task-review-grading.md) before assessment and [Review Workflow](../../task-review/references/review_workflow.md) before dispatch.

## Self-Check and Snapshot

Compare original requirements, revisions, accepted constraints, Target, actual behavior, and task-owned diff. For each Target record requirement, checked version, check performed, observation, evidence, and limitations. Fix known Target failures or required-check failures before dispatch; otherwise Block with an observable recovery condition. Disclose remaining uncertainty without marking an unproven Target complete.

For implementation claims, trace the scenario's active entry point, decisive conditions, blockers, alternate handling, state changes, and consumed result. Code presence, static inference, and runtime observations prove different things. Apply this to R0 investigations too. Narrow unsupported conclusions; never claim unrun checks.

Finish Task Summary, Execution Log, and supported Result evidence. Sync/check, then assess the actual result. For explicit workspace-local files use `snapshot <id> --file <relative-path> [--file ...]`. Include every relevant source/evidence file, tracked deletion, and both rename paths. The immutable manifest pins bytes and Git HEAD/index identities; HEAD alone is insufficient in a dirty workspace. Non-workspace/no-file identities remain owner-attested.

Managed snapshots do not discover omitted scope, follow symlinks, run checks, or capture unstaged permission changes. `check-evidence <id>` checks registered snapshots and reports without changing state; `--include-legacy` checks historical report links without migration. Structural check/validate never proves semantic risk, complete scope, isolation, or actual check execution.

## Pi dispatch

For a managed text snapshot on Pi, check that `csl_subagent_spawn` supports the reviewer role in task mode. Analysis, Explorer and candidate mode cannot satisfy this gate. Before Required, check that every snapshot file can be read through Pi. Grant the narrowest authorized files or recursive directories that cover the snapshot and useful related sources. Only the snapshot identifies required deliverables. Extra files examined during review are pinned separately in `workspaceEvidence`. Do not trim the review scope. Use another suitable isolated facility for unsupported scopes. A permission, configuration, scope or evidence failure is not an absent host facility.

After step 1 below, call `csl_subagent_spawn` with `role:"reviewer"`, `input:{mode:"task",taskId,snapshot}` using the assessment snapshot, explicit `files` and/or `directories` and the factual packet in `task`. Use `.` only when the entire workspace is authorized. The extension adds the fixed prompt and ledger. The child can list, find, search, page through text and inspect Git status and diffs for authorized files. Follow all page continuations in order for every snapshot file. Set `maxTurns`, `timeoutMs` and `maxTokens` as needed. Budget exhaustion does not complete a pass. Wait using `csl_subagent_wait` and the returned `runId`. Interrupted waiting leaves the run active. Check status, identity, full scope, coverage, risks and findings. Completed means feedback returned, never approval.

Preserve the returned `output` verbatim in an owner-controlled feedback file. Register it under Review Reports with the same run ID, task, snapshot and actual outcome. Treat incomplete output, drift or errors as unsuccessful under steps 4–5. Never trust a proposed outcome over contradictory evidence or pass on an unresolved risk. Only the owner verifies findings and updates the gate.

## Dispatch and Remediation

1. Record a current `assess-review`. Apply [the automatic R2 capability check](../../task-core-lib/shared/protocols/task-review-grading.md#automatic-r2-review-capability). For an eligible skip, record `no-subagent` and return to final verification without dispatch. Otherwise set `review <id> required --evidence <reason>`, then `status <id> in_review` before invoking task-review. Explicit review overrides exemptions; existing Required never becomes Skipped.
2. Supply the factual packet and fixed prompt in Review Workflow: original requirements and revisions, constraints, Target, actual artifacts/diff, scope identity, applicable rules, allowed checks, limitations, per-Target evidence references, and prior ledger/next finding ID. Exclude author defense, private reasoning, confidence, grades, desired verdict, and the author's implementation conversation.
3. Use an actual fresh subagent with read-only tools, never a fork or prompt-only isolation. The Reviewer reads requirements and artifacts before detailed author evidence. Freeze all reviewed content while it runs.
4. If dispatch, execution, artifact access, or required persistence fails, report the exact failure and run/workspace state, preserve available output, and Block with an observable recovery condition. Never replace a mandatory pass with inline self-review or another execution mode. Infrastructure failure does not increment finding streaks; stricter host retry rules apply.
5. Persist every returned pass before acting on findings or recording a terminal gate. Verify findings against actual evidence. Confirmed findings and Target-blocking evidence gaps return the task to In Progress for remediation. For a suspected false positive, supply counterevidence for the next fresh pass; never remove an unresolved finding unilaterally.
6. Refresh affected evidence, review assessment, and packet, set Required, re-enter In Review, and dispatch a fresh pass. Repeat without a total round limit, subject to the stall guard below.
7. Record Passed only when a current independent pass has no Critical Finding, Concern, or Target-blocking Unverified Risk, and actual artifacts still match its scope. The owner records Passed; the Reviewer never approves or changes state.

Requirement, artifact, relevant evidence, or Queue graph drift invalidates affected assessment and terminal review. Recheck scope before accepting feedback and before completion. Refresh self-check and obtain a fresh pass; never reuse an old no-findings response or treat a filename list as a content identity. If identity cannot be established, Block on that evidence gap.

## Finding Ledger

Use exactly one temporary `## Review` while findings are unresolved or stalled:

```markdown
## Review
- Schema: task-review-ledger/v1
- Pass: <positive integer>
- Next finding: <positive integer>
- `TR-<n>` | no-progress=<0|1|2> | <location> | <required outcome>
```

Give every Critical Finding, Concern, and Target-blocking risk a stable increasing TR-ID; first appearance has streak 0. Never reuse IDs or reset peers when adding a finding. The next fresh Reviewer classifies every previous ID as resolved, substantive progress, or no progress, with evidence. Preserve an ID when the same root problem and required outcome move or change wording/severity.

Increment only no progress. Evidence-backed artifact progress, valid reclassification, or newly actionable evidence resets to 0; resolution removes the item. Text churn, repeated checks, restatement, and unsupported relabeling are not progress.

At `no-progress=2`, stop dispatching, record Block with stalled IDs/evidence as Reason and the necessary user decision or material artifact/evidence change as Unblock when, then set Blocked. Never record Passed to escape a stall. Resume only after the condition occurs and new evidence supports resetting affected streaks; the core rejects stalled ledgers.

When a fresh pass resolves every item without substantive drift, use:

`review <id> passed --resolve-ledger --snapshot <exact-assessment-identity> --evidence <pass-and-per-ID-resolution>`

This removes the ledger and records Passed atomically, retaining the unchanged assessment and clearing Verification. It requires In Review, Required, a current fingerprint, matching snapshot, and no stalled item. Verify external content and every resolution yourself. Do not hand-delete the final ledger then sync. Intermediate manual ledger edits require normal sync and renewed assessment/pass. Duplicate, unknown-schema, or malformed ledger-like sections fail closed; one historical unmarked Review remains readable.

## Review Reports

Keep a persistent `## Review Reports` separate from the temporary ledger. Save feedback while In Review/Required:

`review-report <id> --input <feedback-file> --snapshot <assessment-identity> --outcome <outcome> --mode <actual-mode> [--run <run-id>]`

Outcomes: findings, no blocking findings, incomplete, invalidated by drift. Modes: independent subagent, non-independent self-review, incomplete. These are attestations, not proof of independence. The CLI allocates the next unused round across files/index, pads to at least two digits, preserves returned bytes under an owner header, binds snapshot and Task fingerprint, and registers SHA256. It uses locking and rollback but is not a cross-file crash transaction.

Reports use the active task root's `artifacts/<id>/reviews/round-<NN>.md`. Never overwrite or renumber; round number is independent of ledger Pass. Preserve findings, stable IDs, dispositions, actual checks, inherited evidence, and coverage limits. Keep owner conclusions separate and mark necessary redactions. Never store hidden reasoning, full transcripts, or secrets. A failure report is incomplete, not a completed review.

The managed index uses `task-review-reports/v1` and columns Round, Report, Snapshot, Outcome, SHA256, with task-relative links. Retain existing rows as legacy; move incompatible legacy prose outside the index before explicit registration rather than silently certifying it. Recover an already saved round with `review-report <id> --existing-round <NN>`; it verifies the header/current assessment, never overwrites. Compare recovered feedback with actual output.

Before terminal gates and completion, verify the path stays inside the owning reviews directory, bytes/digest, header/index round and snapshot correspondence, current scope, and coverage. A row or file never proves independence. Managed Passed requires the latest matching snapshot/fingerprint report to attest an independent pass with no blocking findings. The core verifies mechanical correspondence; the owner verifies actual isolation and conclusions.

The index survives completion. Historical reports retain each pass's observation; later corrections use clearly labeled owner notes without rewriting feedback. Only the active ledger tracks current finding state. Index-only bookkeeping is excluded from the fingerprint and needs no sync; this never exempts changed requirements, artifacts, Result, active ledger, or substantive evidence. Do not create an empty index for skipped review or backfill untouched history. Standalone review without an owning task remains no-file.

## Historical Gates

`Approved` remains readable for existing records. It is not a new task-review result or an instruction to load an unavailable approval workflow. Preserve existing approval/review obligations on resume; do not silently substitute an ordinary pass or delete the obligation. If the required capability is unavailable, report it and Block the dependent transition. Never load archived skills as an alternative execution route.
