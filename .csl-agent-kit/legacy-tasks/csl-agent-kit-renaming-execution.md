---
legacy: true
task_id: csl-agent-kit-renaming-execution
reason: historical
source_sha256: fad63523ed420abeb7dee147f719f60f8436478d0f696a4308d7b70c9b8f4657
---

# CSL Agent Kit Renaming Execution

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/csl-agent-kit-renaming-execution/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/csl-agent-kit-renaming-execution/original.md)

```
# CSL Agent Kit Renaming Execution

## Plan

- [x] Update package and plugin metadata from `CSL Skills` / `csl-skills` / skill-only wording to `CSL Agent Kit` / `csl-agent-kit` / toolkit wording.
- [x] Update README and install examples to use the new branding and repository path while preserving skill invocation compatibility.
- [x] Update installer output/comments to match the new project name.
- [x] Run JSON, script, package, stale-name, diff, and status verification.
- [x] Record review evidence and unresolved compatibility risks.

## Review

Renaming executed for the current project surfaces:

- `package.json`: package name is now `csl-agent-kit`; description and keywords describe a multi-client agent toolkit.
- `README.md`: title is now `CSL Agent Kit`; opening positioning covers skills, plugins, commands, hooks, and Pi extensions; install examples use `SSBun/agent-kit` and `CSL@SSBun-agent-kit`.
- Plugin metadata: Claude, Cursor, Codex, and `.agents` marketplace descriptions now use `CSL Agent Kit` / toolkit wording.
- `scripts/install.sh`: installer comment and Claude Code install hint now use the new Agent Kit name.

Compatibility choices:

- Kept plugin IDs / command namespace as `CSL` / `csl`, preserving `/CSL:<skill>` invocations and `codex plugin add csl@CSL` behavior.
- Kept the standard `skills/` directory and individual skill names unchanged.
- Kept `~/.ssbun-skills/` user data paths unchanged to avoid breaking existing SOP and tips storage.

Verification performed:

- `node -e "JSON.parse(require('fs').readFileSync('package.json','utf8'))"`
- `jq . .claude-plugin/plugin.json .cursor-plugin/plugin.json .codex-plugin/plugin.json .claude-plugin/marketplace.json .cursor-plugin/marketplace.json .agents/plugins/marketplace.json >/dev/null`
- `bash -n scripts/install.sh`
- `npm pack --dry-run --json`
- `rg -n "CSL Skills|csl-skills|SSBun/skills|SSBun-skills|Agent skill collection" README.md package.json .claude-plugin .cursor-plugin .codex-plugin .agents scripts pi docs commands hooks`
- `git diff --check -- package.json README.md .claude-plugin/plugin.json .cursor-plugin/plugin.json .codex-plugin/plugin.json .claude-plugin/marketplace.json .cursor-plugin/marketplace.json .agents/plugins/marketplace.json scripts/install.sh tasks/todo.md`
- `git status --short --untracked-files=all`

Unresolved risks:

- GitHub repository rename to `SSBun/agent-kit` still needs to happen outside this code edit, or install examples will depend on that future path existing.
- Some repository files are already dirty from unrelated work; this task only changed the naming surfaces listed above plus this task record.
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Update package and plugin metadata from `CSL Skills` / `csl-skills` / skill-only wording to `CSL Agent Kit` / `csl-agent-kit` / toolkit wording."
  },
  {
    "id": "s2",
    "description": "Update README and install examples to use the new branding and repository path while preserving skill invocation compatibility."
  },
  {
    "id": "s3",
    "description": "Update installer output/comments to match the new project name."
  },
  {
    "id": "s4",
    "description": "Run JSON, script, package, stale-name, diff, and status verification."
  },
  {
    "id": "s5",
    "description": "Record review evidence and unresolved compatibility risks."
  }
]
```
