# Low-Risk Finalize

For an In Progress R0/R1 outcome with no explicit or existing review obligation, `finalize` combines Result, assessment, Skipped, final Verification, Completed, and index maintenance:

```text
finalize <id> <R0|R1> --result "T1: <checked observation>" [--result ...]
  --reason <classification-ground> --snapshot <current-content-identity>
  --evidence <self-check-reference>
  [R1: --clarity <ground> --impact <ground> --risk <ground> --verification <ground>]
  --final-verification <actual-final-observation>
```

Finish Execution Log and Task Summary. Check the work and supply actual observations through `--result`. Do not claim those observations are already persisted. Sync/check, freeze scope, compare final content with the evidence, and refresh anything changed before finalize. Supply every Target exactly once and all required grounds.

The command does not execute checks, select risk, infer a conversational review request, or prove semantic coverage. R2 uses separate commands, including the capability check before Required. Explicit or existing review obligations always require the normal review path. Missing evidence, drift, unfinished children, Block, or an active ledger reject finalize. Managed evidence is checked before committing.

Writes are locked and rollback-capable, not a cross-file crash transaction. New contents and recovery copies are prepared before replacement; terminal task state is committed last. Failed commits restore original bytes. If filesystem recovery also fails, preserve recovery copies and report exact unrecovered paths; never claim rollback succeeded without evidence.

After success run `check <id>` and `validate`. Do not repeat assessment/review writes that would clear final Verification. The separate lifecycle commands remain available.
