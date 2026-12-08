# Self Assessment

After owner self-check and supported Result observations, assess the actual outcome before Review Assessment or independent review. Write exactly one `## Self Assessment` with columns `Dimension`, `Grade`, `Basis and evidence`, and `Limitations`, and exactly three rows: Simplicity, Stability, Completeness. Localize labels and prose to the user's language.

Each row needs concrete evidence and a specific limitation, including its consequence; state when no material gap is known. Reference existing Result evidence instead of copying logs. Future checks are not completed evidence. Use only S, A, B, C, strongest first; no numbers, percentages, averages, overall score, or N/A.

| Grade | Simplicity | Stability | Completeness |
| --- | --- | --- | --- |
| S | Directly solves the complete problem with suitable existing capabilities and no identified unnecessary abstraction, dependency, or change. | Normal behavior, critical boundaries, and relevant regression risks have appropriate verification; no known material risk remains. | Every agreed requirement and necessary supporting item is delivered; all observable acceptance conditions are confirmed. |
| A | Direct and clear, with only minor redundancy that does not materially increase maintenance cost. | Main behavior and critical risks are verified; remaining uncertainty is bounded and non-critical. | Core result and supporting items are delivered; only non-critical work outside required acceptance conditions remains, without affecting use. |
| B | Avoidable duplication, indirection, or overengineering materially increases maintenance cost. | A critical path, boundary, or compatibility behavior lacks evidence, or a substantive risk remains. | A necessary entry point, configuration, integration, deliverable, or acceptance evidence is missing. |
| C | Bypasses the root cause or introduces disproportionate complexity requiring redesign. | A crash, data-loss/integrity issue, security failure, or important regression is demonstrated. | The core result is absent or materially differs from the user's goal. |

Assign the highest grade whose entire criterion is supported. Missing critical evidence caps the affected dimension at B; a demonstrated C condition takes precedence. Unknown is not passed. S/A describe the checked scope, never a probability or a guarantee.

Simplicity means least necessary complexity, not fewest lines; required validation, security, and compatibility are not excess. For documents, workflows, and no-file results, Stability includes contradictions, misleading claims, and downstream execution risk. A passing build alone is insufficient. Completeness covers user requirements and preserved boundaries, not merely implementation steps; do not invent work to earn S.

Any B/C requires remediation, additional evidence, or an honest Block. Fix known defects before review. Strong dimensions cannot compensate for weak ones. S/A never waives an unproven Target, failed check, or required review. Grades do not choose R0/R1/R2; omit them as persuasive evidence from the Reviewer packet.

Run `sync` and `check` after writing. This section participates in the fingerprint; freeze it during review. After final verification compare it with current observations: if unchanged, complete without rewriting; otherwise return to In Progress, refresh the row and affected Result evidence, sync/check, renew assessment, any required fresh review, and final verification. On reopen replace this section; never append to Completed or untouched historical records.

Apply to R0/no-file outcomes, normal complete/finalize, Queue children, and the parent's own integration result. A parent never aggregates child grades or claims child-owned changes. No-file Simplicity may be S when no change was needed and none was made; omitted necessary work does not qualify. A Pending planning-only handoff does not grade an unimplemented outcome.

Keep grades in the canonical record and omit them from user-facing replies unless explicitly requested. Still disclose material checks, limitations, risks, and unfinished work. This is an Agent requirement: the CLI does not mechanically validate scorecard presence, grades, or actual adherence.
