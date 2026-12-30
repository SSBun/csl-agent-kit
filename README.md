<div align="center">

<img src="docs/assets/logo.svg" width="104" height="104" alt="CSL Agent Kit logo, a C-shaped module connecting skills and workflows">

# CSL Agent Kit

*I may no longer write every line of code, but I still need to understand what is happening in my project.*

**Keep track of your work across Pi sessions.**

Open `/tasks` in the same project to find a task, check its progress and revisit decisions after you close the original session. CSL Agent Kit runs only in Pi.

[![npm version](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 or later](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![License MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Quick start](#quick-start) · [Skill catalog](#skill-catalog) · [Configuration guide](docs/guide.md) · [Report an issue](https://github.com/SSBun/csl-agent-kit/issues)

**English** · [简体中文](docs/i18n/zh-CN/README.md) · [繁體中文](docs/i18n/zh-TW/README.md) · [日本語](docs/i18n/ja/README.md) · [한국어](docs/i18n/ko/README.md) · [Deutsch](docs/i18n/de/README.md) · [Français](docs/i18n/fr/README.md) · [Español](docs/i18n/es/README.md) · [Português (Brasil)](docs/i18n/pt-BR/README.md) · [Русский](docs/i18n/ru/README.md)

</div>

## Three tasks. Which one needs you?

Yesterday you decided to keep JSON output unchanged. Today you open `/tasks` in a new Pi session. Two tasks are blocked. Only one needs your decision.

| Sample task | Status | What to do next |
| --- | --- | --- |
| `api-fields` | Blocked | Choose `id,name` or `name,id` for the CSV header. |
| `csv-export` | Blocked | Wait for the field order. Check the earlier JSON decision before editing. |
| `fix-label` | In progress | Continue the typo fix independently. |

[Recreate these sample records without a model call (Chinese guide)](docs/three-tasks.md) · [Install from source](docs/release-candidate.md)

<details>
<summary>Example prompts and CLI help</summary>


```text
Use task to plan this change without editing the product code yet.
Use task to review my current changes and report problems without editing files.
Use agent-rules to list the rules that apply to this project.
```

These are example prompts. The host and model generate the replies. The CLI help output below omits color and the update notice.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## Quick start

**Check your version first.** This guide describes the source checkout. The npm 5.0.0 package lacks the Guard, Memory, Settings and Subagent extensions. Check `npm view @ssbun/csl-agent-kit version` before installing. For the source workflow, see the [candidate notes and walkthrough](docs/release-candidate.md).

**Memory is on by default.** On supported macOS and Linux installations, npm starts a background download of the [Qwen3-Embedding-0.6B Q8_0 model](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF) (about 639 MB). Local packages and installs with scripts disabled can start it at the first project session. Use Node 22.19+ with native SQLite, curl and the optional `node-llama-cpp` dependency. Keyword search works offline.

Pi initializes project memory and indexes project records locally. Future visible exchanges and relevant project evidence can go to your configured **formation model provider**. Queues and records are local plaintext. To opt out, set `CSL_MEMORY_ENABLED=0` in the environment for installation and Pi. To skip only embeddings, set `CSL_MEMORY_EMBEDDING=0`. Disable project learning in `/csl-settings` → Memory. This preserves existing records. Check model preparation with `csl-agent-kit memory embedding status --json`.

Install Pi first. The CLI requires Node.js 18 or later. Use Node.js 22.19+ for persistent subagents.

### Source checkout · Try the demo

Follow the [two-session walkthrough](docs/release-candidate.md) to install the local checkout with Memory disabled.

### Published npm package

Preview the registry version’s installation plan. `npx` can download the package and run installation scripts even with `--dry-run`.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Install the package directly in Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Run `/reload` in Pi, then try `/skill:task`.

For regular CLI use, install it globally.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

The npm package and the current source may have different versions. The badge shows the npm version. Features described here may require a newer checkout. See the [CHANGELOG](CHANGELOG.md) for changes.

The core skills work without CSL Skills. For optional development and domain skills, follow the instructions in that repository. Its installer requires Node.js 22.18+ and the Pi CLI for Pi. [Installation guide (Chinese)](docs/guide.md#源码检出与技能安装)

## What you can do

| Scenario | Capabilities | Result |
| --- | --- | --- |
| Plan a change | `task` | Define the expected result and resolve open questions before editing code. |
| Run a task | `task` | Run ordered steps or a dependency graph with parallel child tasks. |
| Apply shared requirements across tasks | `task`, `agent-rules`, `agent-sops` | Maintain long-lived specifications, persistent rules, and procedures for specific situations. |
| Review a change | `task` | Get findings without edits. |

The task workflow can prepare a plan, execute one outcome, or coordinate several outcomes. The default confirmation mode shows the goal before substantial implementation. SOLO reduces repeated workflow confirmations within the scope the user authorized. Review is based on risk. Complex or high-risk work requires independent review. If the reviewer cannot finish, retry or leave the task blocked. Additional model calls can incur charges.

## Session Guard · Supervise a task in Pi

Describe the work in the main Pi session. For example, schedule three checks of `status.txt` at ten-minute intervals. For a project deliverable, bind Guard to the focused task and its verification requirements.

Open `/tasks proposals [tag,tag]`, `/tasks memory`, or `/tasks sops` to browse each collection. Use `/subagents storage` to inspect local storage.

Open `/guard` to view Activity, Instructions, History and Guard agents. The Guard agents tab shows only evaluations that Guard started for the selected mission in this session. Manage missions in main chat. Each session has one slot. Paused and blocked missions keep it until you resolve and stop them or they finish.

A Loop creates one Task per run. Completion and cancellation both count toward the run limit. Closure does not prove external success. A Goal requires independent evaluation. Scheduling stops when Pi exits. Reopen the same session to resume its checkpoint. Before switching versions, stop old schedules and verify pending actions. The new runtime does not import old records. [Session Guard guide (Chinese)](pi/GUARDS.md)

## Skill catalog

Pi loads nine skills by default from [skills/meta](skills/meta/). The table lists common entry points.

| Category | Skills |
| --- | --- |
| Tasks and topics | [task](skills/meta/task/SKILL.md), [task-grill](skills/meta/task-grill/SKILL.md), [task-mode](skills/meta/task-mode/SKILL.md) |
| Agent tools | [agent-guard](skills/meta/agent-guard/SKILL.md), [agent-hooks](skills/meta/agent-hooks/SKILL.md), [agent-memory](skills/meta/agent-memory/SKILL.md), [agent-rules](skills/meta/agent-rules/SKILL.md), [agent-sops](skills/meta/agent-sops/SKILL.md) |
| Utilities | [archive](skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme) provides 14 additional skills, including `repo-map`, `bug-fix` and `git-conflict`. Install them separately. The built-in commit hook was removed. You can still run `commit-guard` manually from that collection. **Private repository. Access required**.

## Common settings

In Pi with the extensions loaded, use these commands.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` sets the review model, thinking level, and task confirmation preference. The review model and thinking level default to the parent session’s settings. `solo` changes the current project’s saved preference. `inherit` removes the project override. These Pi commands require the extensions.

The user data directory defaults to `~/.csl-agent-kit/` and can be set with `CSL_AGENT_KIT_HOME`. The target layout for project data uses `.csl-agent-kit/`. Before moving data in an older workspace, check what the installed readers and writers support and follow the [storage specification](docs/storage.md).

See the [configuration guide](docs/guide.md) and [storage specification](docs/storage.md).

## Support and limits

- `archive` saves selected messages from the current Pi session. `agent-guard` requires the Pi Guard extension.
- After an update, reload the host as directed. A session that is already running may still use cached skills or extensions.
- Models and external services may require separate credentials or quotas. Installation does not grant access.
- The language switcher applies to the project README. Interface and reference documentation languages vary.
- [GitHub share card](docs/assets/github-preview.png) · [Editable SVG](docs/assets/github-preview.svg) · [Media kit](docs/press-kit.md)

## Documentation

| What you want to do | Where to look |
| --- | --- |
| Choose an installation method, configure rules, or use Pi extensions | [Configuration guide](docs/guide.md) |
| Understand data locations and migration limits | [Storage specification](docs/storage.md) |
| Manage structured tasks, topics and reviews | [Task operations](skills/meta/task/references/operations.md) |
| Create or manage automation hooks | [Agent Hooks](skills/meta/agent-hooks/SKILL.md), [Design notes](docs/rfcs/agent-hooks.md) |
| Check third-party skill sources and upstream changes | [Project procedure for third-party skills](.agents/skills/integrate-third-skills/SKILL.md) |
| See what changed | [CHANGELOG](CHANGELOG.md) |

## Development and contributions

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

These commands check CLI syntax and preview installation. They do not install host integrations. For local development, run `npm link`, then the installer. For Pi you can run `pi install .` from the repository root.

The [CI workflow](.github/workflows/validate.yml) runs CLI checks on Node.js 18 and 20, and the full check on Node.js 22.19.0. The `npm run check` command includes the test suite. The badge links to the current remote CI status.

Report problems through [Issues](https://github.com/SSBun/csl-agent-kit/issues) with the host, version, steps to reproduce, and redacted output. Pull requests are welcome. When changing a skill package, follow [AGENTS.md](AGENTS.md) and run its skill quality check. Brand assets are editable SVGs in the repository and contain no third-party brand graphics.

## License

[MIT](LICENSE) · © 2026 CSL. See each imported skill’s `.repository.json` and license files for its source and terms.
