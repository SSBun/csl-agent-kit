# Project Agent Rules

## Rule Changes

- After modifying any **skill package** under `skills/`, `evals/skills/`, or `.agents/skills/`, load the project-local `csl-evals` Skill and run `node evals/scripts/evals.js check <skill-dir>` from the workspace root for every changed package before claiming completion. Use `--all --workspace .` only for broad Skill changes. Quality failures block completion; review and disclose any accepted warning that affects confidence.
- After modifying **non-skill rules** (AGENTS.md, CLAUDE.md, SOPs under `~/.csl-agent-kit/sops/` or `skills/meta/agent-sops/sops/`, hooks), `csl-evals` does not apply. Verify instead by: (1) structural consistency with existing files of the same kind, and (2) for SOPs — matching the YAML header fields and section template of peer SOPs. Run `adversarial-review` or request human review only when the user explicitly asks for that review; high risk alone does not trigger it.

## Task Files

- Follow `docs/storage.md`. Use the Task CLI for structured records under `.csl-agent-kit/tasks/tasks/<task-id>/task.json`.
- Preserve existing storage. Never dual-write, relocate, convert or delete older records as part of initialization. Use a fresh workspace for v3 verification.
- Update only the owning task. Do not recreate Markdown indexes or legacy Context/Lessons stores.
