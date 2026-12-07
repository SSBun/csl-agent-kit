<div align="center">

<img src="docs/assets/logo.svg" width="104" height="104" alt="CSL Agent Kit logo, a C-shaped module connecting skills and workflows">

# CSL Agent Kit

**Bring skills, rules, and task workflows to your coding agent.**

A personal agent toolkit for Claude Code, Codex, Cursor, and Pi. Use individual skills, or install task management, rules, standard operating procedures (SOPs), and Pi extensions.

[![npm version](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 or later](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![License MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#choose-a-host)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#choose-a-host)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#choose-a-host)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#choose-a-host)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Quick start](#quick-start) · [Choose a host](#choose-a-host) · [Skill catalog](#skill-catalog) · [Configuration guide](docs/guide.md) · [Report an issue](https://github.com/SSBun/csl-agent-kit/issues)

**English** · [简体中文](docs/i18n/zh-CN/README.md) · [繁體中文](docs/i18n/zh-TW/README.md) · [日本語](docs/i18n/ja/README.md) · [한국어](docs/i18n/ko/README.md) · [Deutsch](docs/i18n/de/README.md) · [Français](docs/i18n/fr/README.md) · [Español](docs/i18n/es/README.md) · [Português (Brasil)](docs/i18n/pt-BR/README.md) · [Русский](docs/i18n/ru/README.md)

</div>

## Usage examples

After installation, describe what you want to do in an agent that supports skills, or invoke a skill by name.

```text
Use repo-map to find this repository’s entry points, main modules, and call relationships.
Use bug-fix to find and fix the cause of this exception.
Use task-plan to plan this change without editing the product code yet.
```

These are example prompts. The host and model generate the replies. The CLI help output below omits color and the update notice.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Quick start

The CLI requires **Node.js 18 or later**. Install your agent separately. The Pi extensions require a compatible Pi environment. Check extension support for your Pi environment.

Preview the installation.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

When you have chosen a target, run the interactive installer.

```bash
npx @ssbun/csl-agent-kit install
```

The installer offers a local Cursor plugin, a Codex plugin, and a Pi package. Installation can create or update integrations, links, and registrations, and can run host commands. The `--dry-run` option only shows the plan. The installer saves your selections in the user data directory and preselects them next time. After installation, reload the host as required and try a skill from the examples above.

For regular CLI use, install it globally.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

The npm package and the current source may have different versions. The badge shows the npm version. Features described here may require a newer checkout. See the [CHANGELOG](CHANGELOG.md) for changes.

## Choose a host

| Host | Installation | Usage and limits |
| --- | --- | --- |
| Claude Code | Plugin marketplace commands below | Uses `/csl:<skill-name>` for skills and supports lifecycle hooks. |
| Codex | `csl-agent-kit install --target codex-plugin` | Installs the repository’s root plugin with shared skills and lifecycle hooks. |
| Cursor | `csl-agent-kit install --target cursor` | Run `Developer: Reload Window` after installation. This integration does not inject prompt context. |
| Pi | `csl-agent-kit install --target pi` | The native entry is `/skill:<skill-name>`. The extensions add command aliases, a context bridge, and a settings panel. |

Install the Claude Code plugin through its marketplace.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

To install only skills, use the standalone [Agent Skills CLI](https://skills.sh/).

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Replace `-a codex` with your host, for example `-a cursor`. This method installs skills only. Install the full plugin separately for hooks and Pi extensions. Keep one copy of each skill to avoid loading the wrong version. See the [configuration guide](docs/guide.md#安装选项) for more installation options.

## What you can do

| Scenario | Capabilities | Result |
| --- | --- | --- |
| Explore an unfamiliar repository or diagnose a failure | `repo-map`, `bug-fix`, `git-conflict` | Start from entry points, calls, and error evidence to understand the code or fix the problem. |
| Stop work and resume it later | `task`, `task-plan`, `task-queue` | Keep goals, progress, evidence, and recovery notes in task records. |
| Apply shared requirements across tasks | `topic`, `agent-rules`, `agent-sops` | Maintain long-lived specifications, persistent rules, and procedures for specific situations. |
| Reuse knowledge across tasks | `agent-memory` | Read current knowledge from user and project Markdown. Pi can maintain it in the background. |
| Check and deliver skills | `task-review`, `skill-quality`, `commit-guard` | Review outcomes, run deterministic checks on skill packages, and keep temporary review notes out of commits. |

The task workflow can prepare a plan, execute one outcome, or coordinate several outcomes. The default confirmation mode shows the goal before substantial implementation. SOLO reduces repeated workflow confirmations within the scope the user authorized. Review is based on risk. Complex or high-risk work needs an independent review and a host that supports subagents.

## Skill catalog

Shared skills follow the open [Agent Skills](https://agentskills.io) standard. The host discovers active skills from `SKILL.md` in leaf directories under [skills](skills/). Invocation depends on the host.

| Category | Skills |
| --- | --- |
| Understanding and explanation | [repo-map](skills/dev/repo-map/SKILL.md), [project-index](skills/dev/project-index/SKILL.md), [tldr](skills/dev/tldr/SKILL.md), [align](skills/dev/align/SKILL.md), [eli5](skills/dev/eli5/SKILL.md) |
| Development and collaboration | [brainstorming](skills/dev/brainstorming/SKILL.md), [bug-fix](skills/dev/bug-fix/SKILL.md), [git-conflict](skills/dev/git-conflict/SKILL.md), [code-inline-review](skills/dev/code-inline-review/SKILL.md), [commit-guard](skills/dev/commit-guard/SKILL.md) |
| Tasks and topics | [task](skills/meta/task/SKILL.md), [task-plan](skills/meta/task-plan/SKILL.md), [task-queue](skills/meta/task-queue/SKILL.md), [task-review](skills/meta/task-review/SKILL.md), [task-grill](skills/meta/task-grill/SKILL.md), [task-mode](skills/meta/task-mode/SKILL.md), [topic](skills/meta/topic/SKILL.md) |
| Rules and data | [agent-rules](skills/meta/agent-rules/SKILL.md), [agent-hooks](skills/meta/agent-hooks/SKILL.md), [agent-sops](skills/meta/agent-sops/SKILL.md), [agent-memory](skills/meta/agent-memory/SKILL.md), [agent-migration](skills/meta/agent-migration/SKILL.md), [archive](skills/meta/archive/SKILL.md), [skill-quality](skills/meta/skill-quality/SKILL.md) |
| Graphics and design | [beautiful-mermaid](skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](skills/domain/create-app-icon/SKILL.md), [figma-describe](skills/domain/figma-describe/SKILL.md) |
| Internal workflows | [venom-cli](skills/domain/venom-cli/SKILL.md), [yunxiao](skills/domain/yunxiao/SKILL.md) — These skills need Zhihu tools, accounts, and permissions. |

`code-inline-review` adds temporary source review notes only on request. `archive` preserves a selected range of visible messages in the current Pi session. `deliberate`, `adversarial-review`, `analyze-project`, `release`, and `zhihu` are listed in the [archive](deprecated/README.md). The archived implementations of `deliberate` and `adversarial-review` are pending on `main`. The regular `task-review` skill remains available.

The separate `task-execute` skill and the `task-topic` name require a checkout that includes the task workflow update. The catalog links to the entries on `main`.

## Common settings

In Pi with the extensions loaded, use these commands.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` sets the review model, thinking level, and task confirmation preference. The review model and thinking level default to the parent session’s settings. `solo` changes the current project’s saved preference. `inherit` removes the project override. These Pi commands require the extensions.

Session Guard requires Pi to load the Guard extension from CSL Agent Kit. `/guard create` starts a guard with its own daemon, session, and timer. `/guard` opens the picker. Guards share a panel with tasks and topics. The initial version uses Rex to view its terminal. See the [Session Guard guide](pi/GUARDS.md) for usage, lifecycle, and support limits.

The user data directory defaults to `~/.csl-agent-kit/` and can be set with `CSL_AGENT_KIT_HOME`. The target layout for project data uses `.csl-agent-kit/`. Before moving data in an older workspace, check what the installed readers and writers support and use `agent-migration` for an explicit migration. Old Memory formats stay read-only and need an explicit upgrade. Memory does not automatically import legacy Context/Lessons or create historical backups.

See the [configuration guide](docs/guide.md), [storage specification](docs/storage.md), and [Memory documentation](docs/memory.md).

## Support and limits

- This is a personal toolkit with general-purpose skills and internal workflows. Choose the skills that apply to your work.
- Context injection, commands, and tools vary by host. Background maintenance of session Memory is available in Pi.
- After an update, reload the host as directed. A session that is already running may still use cached skills or extensions.
- Models, image generation, design platforms, and internal workflows may require separate credentials, services, or quota. Installation does not grant this access.
- The language switcher applies to the project README. Interface and reference documentation languages vary.
- The repository includes a [share image](docs/assets/social-preview.png) and its [editable SVG](docs/assets/social-preview.svg). The GitHub repository still uses its default social preview.

## Documentation

| What you want to do | Where to look |
| --- | --- |
| Choose an installation method, configure rules, or use Pi extensions | [Configuration guide](docs/guide.md) |
| Understand data locations and migration limits | [Storage specification](docs/storage.md) |
| Find knowledge, configure maintenance, or upgrade an old Memory library | [Memory](docs/memory.md) |
| Manage long-lived topics and shared specifications | [Topic contract](skills/meta/topic/references/topic-contract.md) |
| Create or manage automation hooks | [Agent Hooks](skills/meta/agent-hooks/SKILL.md), [Design notes](docs/rfcs/agent-hooks.md) |
| Check third-party skill sources and upstream changes | [Project procedure for third-party skills](.agents/skills/integrate-third-skills/SKILL.md) |
| See what changed | [CHANGELOG](CHANGELOG.md) |

## Development and contributions

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

These commands check CLI syntax and preview installation. They do not install host integrations. For local development, run `npm link`, then the installer. For Pi you can run `pi install .` from the repository root.

The [CI workflow](.github/workflows/validate.yml) runs CLI checks on Node.js 18 and 20, and the full check on Node.js 22.19.0. The `npm run check` command includes the test suite. The badge links to the current remote CI status.

Report problems through [Issues](https://github.com/SSBun/csl-agent-kit/issues) with the host, version, steps to reproduce, and redacted output. Pull requests are welcome. When changing a skill package, follow [AGENTS.md](AGENTS.md) and run its skill quality check. Brand assets are editable SVGs in the repository and contain no third-party brand graphics.

## License

[MIT](LICENSE) · © 2026 CSL. See each imported skill’s `.repository.json` and license files for its source and terms.
