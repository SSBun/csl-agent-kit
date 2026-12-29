# Target Presentation

Load when the alignment protocol requires displaying a Target or Safety Confirmation. Presentation does not change authorization, waiting, or SOLO semantics.

## Target Body

Keep the visible title exactly `Task Target`. Localize labels and prose to the conversation language:

```markdown
**Task Target**

- **Outcome**: <intended user-visible or system result>
- **Done when**:
  - <observable completion condition>
- **Boundaries**: <material scope boundary>
```

Outcome and Done when are required. Include Boundaries only when omission could mislead. Show the complete current goal, conditions, and inherited constraints. Do not add implementation methods, commands, file inventories, internal plans, code fences, or checkboxes.

In Pi call `render_task_target` with plain text `outcome`, a nonempty `doneWhen` array and optional `boundaries` array. Use one distinct nonblank line per item. Submit the complete current candidate each time the user revises it. Keep the arguments only in the conversation until registration. The tool renders the panel without granting approval, registering work or changing the waiting rules.

If rendering is unavailable, fails or truncates content, use the Markdown fallback without raw ANSI. Preserve the same fields. On success render once. Keep any required question or change list outside the panel and do not repeat its body.

## Waiting and Wording

For ordinary L2 confirmation, output the complete Target and one short neutral question asking whether it accurately expresses the intended goal. End the turn and wait. Preserve explicit local holds and name only requested items when that is the sole pending check. Do not repeat the Target, explain workflow mechanics, or add a routine waiting notice.

For L4 append a localized changes section listing only material commitment deltas: dimension, current authorization, proposed change. Ask whether those changes are acceptable and wait. Keep the complete Target visible; do not reduce the check to approval of changed words.

For L3 ask one focused question about the exact blocking user-owned ambiguity. Do not show a guessed Target or generic approval prompt.

SOLO displays the complete Target and continues immediately with no confirmation footer. Colors never create a checkpoint where none is required.

These wording boundaries apply to all task-family user-facing replies. Omit internal guard levels, action/reason codes, mode and bookkeeping explanations, rule sources, protocol text, and Skill paths unless the user explicitly asks about them. Preserve concrete facts affecting the decision: scope changes, missing permissions/input, configuration errors, unrecoverable acceptance, or actual approval rejection. Higher-priority disclosure requirements still apply. Inspect surrounding prose and footnotes before sending; do not hide a real blocker to shorten the reply.

## Safety Confirmation

In confirm mode, at the independent action boundary display localized `Safety Confirmation`: action, affected object, consequence, and one short confirmation question. Wait before that action. Do not append it to a Target question or use it to accept a different goal. SOLO follows its separate substantive-safeguard rules.
