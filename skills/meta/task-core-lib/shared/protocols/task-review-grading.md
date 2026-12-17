# Task Review Grading Protocol

This is the shared authority for R0/R1/R2 classification, independent of Target alignment and safety. Classify after the owner checks the work and records evidence for each Target. Inspect actual changes, direct consumers, failure paths, and authorized verification. Size, filenames, confidence, or a syntax check alone cannot establish exemption.

| Level | Actual result | Completion route |
| --- | --- | --- |
| R0 | No requested deliverable files changed; lifecycle records alone do not count. | Current assessment, Skipped if eligible, final verification. |
| R1 | Simple changes meet all four exemption grounds below. | Record all grounds, Skipped if eligible, final verification. |
| R2 | Complexity, consequences, or material uncertainty prevent an R1 ground. | Apply the capability check below before Required. Otherwise use In Review and fresh read-only task-review until Passed or Blocked. |

R1 may include small logic changes. All four conditions must have concrete, task-specific grounds:

1. Result clarity: intended result and preserved behavior are settled, with no material unresolved interpretation.
2. Bounded impact: relevant behavior, consumers, and failure paths are understood without coordinating interacting behavioral changes or speculative assumptions.
3. Low risk: failure has limited recoverable consequences; security, authorization, privacy, irreversible operations, finance, and important compatibility boundaries are not waived by a small diff.
4. Sufficient verification: authorized direct comparison or deterministic checks establish acceptance and preserved behavior, with actual observations and limits. A missing required check or unproven Target blocks completion, not merely changes level.

Many mechanical changes can be R1; a one-line permission bypass is R2. A required independent review never becomes Skipped because of unavailability, failure, delay, or findings. A prior Required obligation survives reassessment even when later changes appear simpler. Explicit ordinary review applies at any level; standalone feedback does not recursively review itself. Historical Approved states follow [historical gate recovery](../../../task-execute/references/review-loop.md#historical-gates), not an active approval-workflow route.

## Automatic R2 review capability

After assessment and before setting Required, inspect the current session's actual tools. If a fresh isolated read-only Reviewer can be dispatched, use the normal review loop. On Pi, check for `csl_subagent_spawn` with the reviewer role and task mode and follow [Pi dispatch](../../../task-execute/references/review-loop.md#pi-dispatch). Generic analysis and Explorer do not qualify. Do not treat unsupported scope, missing authorization or configuration failure as absence of a facility.

Only when the host exposes no suitable subagent facility for automatic R2 review, stay In Progress and run `review <id> no-subagent --evidence "<observed capability gap>"`. No extension installation is needed. The CLI records Skipped with `[no-subagent]` and the owner's observation. It cannot inspect host tools or infer user intent. Keep R2, self-check, final verification and all other completion checks. Tell the user why independent review was skipped. Recheck availability before completion and use Required if dispatch becomes available.

### Pre-upgrade recovery

A legacy automatic gate created solely because the host lacked dispatch tools may be corrected only for an audited entry in `legacy-auto-reviews.json`. Verify the original conversation and blocked record before registering its ID and full SHA-256. Exclude explicit requests, launches, failures, findings and uncertain histories. With verified absence of a subagent, use `review <id> recover-auto-no-subagent --snapshot <blocked-record-sha256> --evidence "automatic-only, never-dispatched, no-findings, no-subagent: <observation>"` before resume. This atomically resumes the pinned task and records the automatic skip. Retain R2 and run the normal final checks. Never repin changed records to bypass an obligation.

Explicit review requests, existing obligations and open findings always take precedence. Uncertain availability, configuration errors, permission failures, failed launches, timeouts and incomplete reviews never qualify. Follow the normal failure procedure.

## Assessment and Identity

While In Progress, after self-check and Result, run:

```text
assess-review <id> <R0|R1|R2> --reason <specific-ground>
  --snapshot <content-identity> --evidence <self-check-reference>
```

R1 also requires `--clarity`, `--impact`, `--risk`, and `--verification`. The CLI owns one current `task-review-assessment/v1` Review Assessment with level, grounds, snapshot, evidence, and task fingerprint. Never hand-edit it or merge it into the finding ledger. Flags do not authorize checks.

Identify actual recoverable content: exact clean revision, scoped dirty/index content and relevant untracked/deleted/renamed bytes, or equivalent external identity. HEAD alone is not a dirty-workspace snapshot. For R0 identify the no-file result and evidence; an accessible manifest may carry identities. Exclude unrelated work and secrets.

`task-execute` owns [managed snapshots, reports, and the review loop](../../../task-execute/references/review-loop.md). `snapshot <id> --file ...` pins named bytes and Git identities; `check-evidence <id>` checks them and registered reports. These do not discover omitted scope, run checks, capture unstaged permission changes, select semantic risk, or prove isolation. Plain-text/external identities remain owner-attested. Recheck complete actual scope before terminal gates and completion; snapshots are checkpoints, not continuous monitoring.

## Invalidation and Terminal Gates

- Direct specification edits require sync. Sync, Result changes, reopening, and relevant Queue/Topic changes stale assessment and clear Verification. Skipped is removed; Passed/Approved becomes Required. Do not weaken an existing obligation.
- The fingerprint detects direct substantive drift at terminal gates. It excludes lifecycle status, assessment/review gate, finding ledger, Review Reports index, Block, and final Verification, not the actual specification/Result. Report-index bookkeeping alone needs no sync; changed substantive evidence does.
- External artifact/evidence drift requires In Progress, refreshed self-check/Result/assessment and any required fresh review. Freeze scope during a pass; never reuse a stale identity or no-findings response. Reassessment clears terminal review and Verification even when the level stays unchanged.
- Once a fresh pass resolves every ledger item without substantive drift, `review <id> passed --resolve-ledger --snapshot <exact-assessment-identity> --evidence <pass-and-resolution>` removes the ledger and records Passed atomically, preserving unchanged assessment and clearing Verification. It requires In Review/Required, matching current fingerprint/snapshot, and no stalled finding. The owner verifies external identity and every resolution; do not hand-delete the final ledger then sync.
- Managed Passed requires a registered matching independent report without blocking findings; the core checks bytes/paths/header correspondence, while the owner verifies actual isolation, scope, checks, and conclusions. Historical Approved retains existing R2 ordinary-review obligations.
- All new terminal gates and completion require a current assessment; untouched historical records remain readable. Planning-only Pending handoffs do not assess unimplemented results. Eligible R0/R1 may use task-execute's finalize procedure without waiving evidence or verification.

For Topic-bound work, check adopted/current normative revision, pinned local dependencies, repository identity, and backlink at assessment and terminal gates. A maintenance task adopts its own final change before self-check. Archived/legacy Draft maintenance is distinct from implementation, which needs Active. Topic state never proves specification completeness or permission.

Queue children classify separately. The parent grades only parent-owned changes after verifying integration; no parent-owned changes is R0, not an integration exemption. Child reopening/graph changes invalidate parent gates. Reopen a Completed child before relationship changes; identical reciprocal link is a no-op preserving evidence. Completed children never replace the parent gate.

## Maintainer Validation

Keep task-execute, task-queue, task-review, injected contract, core gates, and fixtures consistent. Cover R1 logic, small high-risk changes, missing grounds, stale evidence, Required obligations, historical states, explicit review, and Queue invalidation. Run only authorized checks and Skill Quality. Policy/core changes remain R2 and follow the same capability check.
