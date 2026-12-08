# Confirmation Configuration

Use the shared resolver at `../task-core-lib/shared/lib/task-mode.js` and CLI at `../task-core-lib/shared/scripts/task-mode.js`, relative to the task-mode Skill directory. Prefer the CLI over direct JSON edits.

Precedence is session > project > global > default confirm. Values are solo, confirm, inherit. Inherit removes only that override; explicit confirm overrides lower SOLO. Existing autonomous values resolve as solo without rewriting; new writes use solo. Never bulk-migrate settings merely to rename a value.

Under CSL_AGENT_KIT_HOME or the default user data root, the resolver owns:

- `settings.json` for global preferences;
- `projects/<canonical-workspace-hash>/settings.json` for project preferences;
- `sessions/<host-workspace-session-hash>/settings.json` for session preferences.

Project preferences are user-local, never repository-provided authorization. Use actual host/session/workspace identity. Never invent an ID or reuse another session's override. Without session identity, query only project/global and disclose that scope. Missing files inherit. Invalid/unreadable participating configuration forces confirm with a diagnostic, not cached SOLO or an alternative root.

Pi exposes task-mode and csl-settings and resolves the actual identity before each Agent turn. Native Codex/Claude Hooks resolve at SessionStart, including resume/compact. After a mid-session change, query using actual identity or restart/resume before relying on it; do not claim runtime loading merely from saved JSON. A resumed child retains its own applicable execution context.

Only an explicit configuration request may change a scope/value. Querying or changing mode never authorizes unrelated execution, resumes a stopped batch, manufactures Target acceptance, or bypasses a host permission. See the Skill for read-back and failure handling.
