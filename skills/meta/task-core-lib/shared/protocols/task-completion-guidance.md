# Task Completion Guidance

Read before an owning Task begins self-check, review, or final verification. The selected Skill, [Task Review Grading](task-review-grading.md) and the [Owner Review Loop](../../../task-execute/references/review-loop.md) own the operation and terminal gate details.

## Mandatory Modification Review

Classify the actual result under the shared Task Review Grading protocol before choosing a completion gate. R0 has no requested deliverable file changes; lifecycle records alone do not count. R1 permits simple, low-risk changes, including small logic changes, with concrete grounds for clear results, bounded impact, low consequences and sufficient authorized verification. R2 covers complex, high-risk or materially uncertain changes and follows the [automatic R2 capability check](task-review-grading.md#automatic-r2-review-capability). Diff size or confidence alone cannot justify exemption. `task-execute` and `task-review` own the detailed assessment, handoff, evidence, ledger and recovery procedures.

- The main Agent compares original requirements, effective revisions and accepted constraints with the actual result, fixes known failures, and records current per-Target observations, checks and limitations before review. Do not outsource known unfinished fixes or claim unperformed checks.
- If eligible, record `no-subagent` before Required, disclose the skipped automatic R2 review and continue to final verification. Otherwise, for R2 or explicit ordinary review, mark Required, enter In Review and dispatch one read-only `task-review` pass using an actual fresh subagent. Supply factual requirements, artifacts and accessible evidence, not the author's implementation conversation or desired verdict. The Reviewer checks requirements and artifacts before detailed author evidence; previously checked behavior is not exempt.
- Unavailable or failed mandatory review Blocks the task with a concrete recovery condition. Self-review cannot substitute or justify Passed; failure cannot downgrade R2, and an existing Required obligation cannot become Skipped. Follow host failure rules without silently switching modes. A prompt alone does not establish independence.
- Bind assessment, self-check, review and final verification to actual content and evidence. Freeze the review scope during a pass. Relevant drift invalidates affected conclusions: refresh self-check, assessment and any required fresh review. Recheck actual external artifacts before terminal gates and completion; core checks do not establish semantic risk, complete scope or continuous filesystem freshness.
- Direct task specification edits require sync, which invalidates assessment, terminal review and Verification evidence. Reopen a Completed task before changing its specification.
- Any confirmed finding returns the task to In Progress for remediation. A missing-evidence risk also returns it when the gap prevents Target verification. The main Agent verifies findings against actual evidence; a suspected false positive needs counterevidence checked by a fresh pass, not unilateral removal. Refresh affected self-check and stale evidence and repeat with a fresh pass without a fixed total round limit.
- Preserve stable finding IDs and the task-local Review ledger under `task-execute` and `task-review` rules. Their stall guard stops further passes, Blocks with the stalled IDs and an observable unblock condition, and returns the needed decision/input to the user. Never disguise no progress, bypass the unblock condition or convert a stall to Passed. Those Skills own ledger schemas, counters, resolution and resume rules.
- Only the interaction owner records Passed, after a current independent pass has no confirmed finding or Target-blocking evidence gap. The Reviewer is feedback-only: it never grants approval or changes task state.
- R0/R1 may skip independent review only with a current evidenced assessment and no explicit or existing review obligation; final verification remains required. Historical Approved states remain readable without authorizing a new approval workflow; preserve existing obligations and report unavailable capabilities rather than silently substituting ordinary review.

## Verification Before Done

Verify the result in proportion to risk using deterministic checks, behavioral comparison, tests, logs, schemas, syntax checks, or other reproducible evidence allowed by higher-priority instructions.

Support important claims with observed evidence. Do not report completion merely because the implementation appears correct.

Before delivery:

- confirm that every observable completion condition is satisfied;
- replace evidence made stale by later changes;
- inspect the result from a skeptical reviewer’s perspective;
- check key assumptions, likely failure modes, and avoidable complexity;
- disclose any material verification that could not be performed;
- report material verification results, risks, limitations and unfinished work.

## After Completion

After final verification and completion, follow the [shared memory protocol](task-memory.md#recording). Leave routine formation to the isolated worker. Keep explicit memory requests and their authorization separate from task completion.
