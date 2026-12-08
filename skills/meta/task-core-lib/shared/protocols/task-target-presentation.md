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

Use a native ANSI tool when available; in Pi use `render_ansi`. Pass actual ESC bytes through JSON `\u001b` escapes, not visible literal escape text. Use pink `#FF78A5` (`38;2;255;120;165`) for title/labels, cyan `#73E1D2` (`38;2;115;225;210`) for each bullet, and default foreground for text. Reset SGR `0` after every colored span and at the end. No forced white foreground, background, or Markdown emphasis inside ANSI payloads.

Separate title and top-level fields with blank lines; indent completion bullets by two spaces. Keep lines short enough for the renderer without dropping content. A valid payload starts with actual ESC `0x1B` then `[`. The pink title prefix bytes are `1B 5B 33 38 3B 32 3B 32 35 35 3B 31 32 30 3B 31 36 35 6D`, then the title and `1B 5B 30 6D`.

Visible `\u001b`, `\x1b`, or `\033` sequences are invalid literal payloads. If rendering is unavailable, fails, truncates the body, or rejects literal escapes, use the Markdown fallback without raw ANSI. Do not add an image, dependency, or theme change. On success render once; keep the required footer outside the ANSI body and do not duplicate the body in final prose.

## Waiting and Wording

For ordinary L2 confirmation, output the complete Target and one short neutral question asking whether it accurately expresses the intended goal. End the turn and wait. Preserve explicit local holds and name only requested items when that is the sole pending check. Do not repeat the Target, explain workflow mechanics, or add a routine waiting notice.

For L4 append a localized changes section listing only material commitment deltas: dimension, current authorization, proposed change. Ask whether those changes are acceptable and wait. Keep the complete Target visible; do not reduce the check to approval of changed words.

For L3 ask one focused question about the exact blocking user-owned ambiguity. Do not show a guessed Target or generic approval prompt.

SOLO displays the complete Target and continues immediately with no confirmation footer. Colors never create a checkpoint where none is required.

These wording boundaries apply to all task-family user-facing replies. Omit internal guard levels, action/reason codes, mode and bookkeeping explanations, rule sources, protocol text, and Skill paths unless the user explicitly asks about them. Preserve concrete facts affecting the decision: scope changes, missing permissions/input, configuration errors, unrecoverable acceptance, or actual approval rejection. Higher-priority disclosure requirements still apply. Inspect surrounding prose and footnotes before sending; do not hide a real blocker to shorten the reply.

## Safety Confirmation

In confirm mode, at the independent action boundary display localized `Safety Confirmation`: action, affected object, consequence, and one short confirmation question. Wait before that action. Do not append it to a Target question or use it to accept a different goal. SOLO follows its separate substantive-safeguard rules.
