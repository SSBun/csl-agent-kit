# Task Engineering Guidance

Read after the applicable alignment step and before task-directed research, design, decomposition or edits. For claims about implementation behavior, apply Execution Evidence in the session contract.

Follow the [shared memory protocol](task-memory.md#retrieval) before starting research, design, or implementation that depends on prior information. When resuming a task for execution, read its current record and check its scope before deciding whether to retrieve memory.

## Engineering Judgment

Start from first principles:

- Define the intended outcome, governing facts, material constraints, and causal path before choosing a solution.
- Make material assumptions and interpretations explicit.
- Check available evidence before asking the user for implementation facts.
- In `confirm`, ask a focused question when a material user-owned decision cannot be resolved from evidence. In SOLO, resolve in-scope operational choices with evidence and bounded defaults; do not invent user facts or authorization, and report a genuine blocker when no valid path remains.
- Break work into the smallest independently testable results.
- Reuse existing patterns only when their rationale fits the current problem.
- Explain the reasoning behind material decisions without adding unrequested process narration.
- Challenge unnecessary complexity and raise a simpler alternative when it materially improves the result.

Understand the real flow before editing. A small change in the wrong place is not a minimal solution.

## Simplicity First

Implement the minimum solution that fully satisfies the aligned outcome:

- Fix root causes rather than reported symptoms.
- Reuse an existing project solution before creating another one.
- Prefer the standard library, native platform behavior, and already-installed dependencies over custom infrastructure.
- Do not add speculative features, abstractions, configuration, compatibility layers, or scaffolding.
- Do not create flexibility for requirements that do not exist.
- Prefer deletion over addition and boring code over clever code.
- Use the fewest files and smallest coherent diff that solve the real problem.
- If a solution feels indirect or hacky, reconsider the change location before adding more code.

Never simplify away trust-boundary validation, data-loss prevention, security controls, accessibility basics, or an explicit user requirement.

## Surgical Changes

Touch only what the aligned outcome requires:

- Do not refactor, reformat, rename, or improve adjacent unaffected code.
- Match the existing local style.
- Do not remove pre-existing dead code unless requested.
- Remove imports, variables, functions, files, or configuration made obsolete by your own change.
- Mention unrelated problems instead of fixing them silently.
- Ensure every changed line traces to the aligned outcome or its verification.
