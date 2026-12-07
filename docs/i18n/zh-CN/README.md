<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="CSL Agent Kit 的 C 形模块标志，连接技能与工作流">

# CSL Agent Kit

**让技能、规范与任务工作流进入你的编程 Agent。**

面向 Claude Code、Codex、Cursor 和 Pi 的个人 Agent 工具集。按需使用单个技能，或接入任务管理、规则、标准操作流程（SOP）与 Pi 扩展。

[![npm 版本](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 或更高版本](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![许可证 MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#选择宿主)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#选择宿主)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#选择宿主)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#选择宿主)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[快速开始](#快速开始) · [选择宿主](#选择宿主) · [技能目录](#技能目录) · [配置指南](../../../docs/guide.md) · [问题反馈](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · **简体中文** · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 先看使用方式

安装后，在支持技能调用的 Agent 中直接描述要完成的工作，或显式调用技能。

```text
请使用 repo-map，帮我找到这个仓库的入口、核心模块和调用关系。
请使用 bug-fix，定位这个异常的原因并修复。
请使用 task-plan，为这项需求准备实施方案，暂不修改产品代码。
```

这些是调用示例，具体回答由宿主与模型生成。下面是 CLI 的帮助输出，省略了版本更新提示和颜色。

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## 快速开始

CLI 要求 **Node.js 18 或更高版本**。目标 Agent 需单独安装。Pi 扩展还依赖兼容的 Pi 环境，各扩展的支持范围以实际环境为准。

先预览安装动作。

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

确认目标后，运行交互式安装器。

```bash
npx @ssbun/csl-agent-kit install
```

安装器提供 Cursor 本地插件、Codex 插件和 Pi 包选项。安装会创建或调整宿主集成、链接及注册，并可能执行对应宿主命令。`--dry-run` 只展示计划。交互选择保存在用户数据目录，下次自动预选。安装完成后按宿主要求重新加载，再尝试上面的技能调用。

需要反复使用 CLI 时，可全局安装。

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm 包与当前源码可能处于不同版本。徽章显示 npm 发布版本，本页所述功能可能需要更新的源码。变更见 [CHANGELOG](../../../CHANGELOG.md)。

## 选择宿主

| 宿主 | 安装入口 | 调用与边界 |
| --- | --- | --- |
| Claude Code | 下方插件市场命令 | 以 `/csl:<skill-name>` 调用技能，支持生命周期 Hook。 |
| Codex | `csl-agent-kit install --target codex-plugin` | 安装仓库根插件，包含共享技能与生命周期 Hook。 |
| Cursor | `csl-agent-kit install --target cursor` | 安装后执行 `Developer: Reload Window`。当前集成不支持 Prompt 上下文注入。 |
| Pi | `csl-agent-kit install --target pi` | 原生技能入口为 `/skill:<skill-name>`。包内扩展提供部分短命令、上下文桥接与设置面板。 |

Claude Code 通过自己的插件市场安装。

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

只安装技能时，可使用独立的 [Agent Skills CLI](https://skills.sh/)。

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

按实际宿主替换 `-a codex`，例如 `-a cursor`。此方式只安装技能。使用 Hook 或 Pi 扩展时需另行安装完整插件。同一个技能保留一份以免加载错误版本。更多安装选项见[配置指南](../../../docs/guide.md#安装选项)。

## 能解决什么问题

| 场景 | 能力 | 使用结果 |
| --- | --- | --- |
| 接手陌生仓库或定位故障 | `repo-map`, `bug-fix`, `git-conflict` | 从入口、调用关系和错误证据着手，理解项目或修复问题。 |
| 让工作可以中断与接续 | `task`, `task-plan`, `task-queue` | 将目标、进展、证据和恢复信息保存在任务记录中。 |
| 让多个任务遵循同一约定 | `topic`, `agent-rules`, `agent-sops` | 维护长期规格、持久规则和按场景加载的流程规范。 |
| 保留跨任务知识 | `agent-memory` | 从用户级与项目级 Markdown 检索当前知识。Pi 可接入后台维护。 |
| 检查与交付技能 | `task-review`, `skill-quality`, `commit-guard` | 审查结果、对技能包执行确定性检查，并防止临时审查说明进入提交。 |

任务流程区分先规划、执行一个结果和管理多个结果。默认确认模式会在非平凡实施前展示目标。SOLO 在用户授权范围内减少框架内的重复确认。审查按实际风险分级。复杂或高风险结果需要独立审查，也需要宿主具备相应子 Agent 能力。

## 技能目录

共享技能采用开放的 [Agent Skills](https://agentskills.io) 标准。活动源文件位于 [skills](../../../skills/)，通过叶子目录中的 `SKILL.md` 发现。调用形式依宿主而定。

| 分类 | 技能 |
| --- | --- |
| 理解与讲解 | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| 开发与协作 | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| 任务与主题 | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| 规范与数据 | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| 图形与设计 | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| 内部业务 | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — 面向知乎业务环境，需要相应工具、账号与权限。 |

`code-inline-review` 仅在明确要求时添加临时源码审查说明。`archive` 保存当前 Pi 会话中指定范围的可见消息。`deliberate`、`adversarial-review`、`analyze-project`、`release` 和 `zhihu` 列在[归档目录](../../../deprecated/README.md)。`deliberate` 和 `adversarial-review` 的归档实现尚未进入 `main`。普通 `task-review` 保持可用。

独立的 `task-execute` 技能和 `task-topic` 名称需要包含任务工作流更新的源码。上表链接到 `main` 当前的技能入口。

## 常用配置

在已加载扩展的 Pi 中运行以下命令。

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` 管理审查模型、思考强度和任务确认偏好。默认审查模型与思考强度继承父会话。`solo` 修改当前项目的持久偏好，`inherit` 移除项目覆盖。这些 Pi 命令依赖对应扩展。

Session Guard 需要 Pi 加载 CSL Agent Kit 提供的 Guard 扩展。`/guard create` 创建具有独立 daemon、会话和计时器的 Guard，`/guard` 打开选择菜单。Guard 与任务及 Topic 共用面板，首版通过 Rex 查看终端。用法、生命周期与支持边界见 [Session Guard 指南](../../../pi/GUARDS.md)。

用户数据根默认是 `~/.csl-agent-kit/`，可通过 `CSL_AGENT_KIT_HOME` 指定。项目级数据目标根是 `.csl-agent-kit/`。迁移旧工作区前，先核对实际读写方支持，再通过 `agent-migration` 显式迁移。Memory 旧格式库保持只读，升级需显式执行。Memory 不自动导入旧 Context/Lessons 或创建历史备份。

详见[配置指南](../../../docs/guide.md)、[统一存储规范](../../../docs/storage.md)和 [Memory 文档](../../../docs/memory.md)。

## 支持范围与限制

- 这是个人工具集，包含通用技能与内部业务技能。请选择适合自己的技能。
- 不同宿主的上下文注入、命令和工具能力有差异。Pi 支持 Memory 会话后台维护。
- 更新后按宿主要求重载。已运行的会话可能仍使用缓存的技能或扩展。
- 模型、图像生成、设计平台和内部业务等能力可能需要额外认证、服务或额度。安装本包不会提供这些权限。
- 语言切换适用于项目 README。软件界面和专题文档的可用语言各有不同。
- 仓库包含[分享封面](../../../docs/assets/social-preview.png)和[可编辑 SVG](../../../docs/assets/social-preview.svg)。GitHub 仓库目前仍使用默认的分享预览。

## 文档导航

| 想做什么 | 文档 |
| --- | --- |
| 选择安装方式、配置规则或使用 Pi 扩展 | [配置指南](../../../docs/guide.md) |
| 理解数据位置与迁移边界 | [统一存储规范](../../../docs/storage.md) |
| 检索知识、配置后台或升级旧 Memory | [Memory](../../../docs/memory.md) |
| 管理长期主题及共享规格 | [Topic 契约](../../../skills/meta/topic/references/topic-contract.md) |
| 创建或管理自动化 Hook | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [设计说明](../../../docs/rfcs/agent-hooks.md) |
| 检查第三方技能源与上游更新 | [本仓库的第三方技能整合流程](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 了解版本变化 | [CHANGELOG](../../../CHANGELOG.md) |

## 开发与贡献

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

以上命令检查 CLI 语法并预览安装，不安装宿主集成。需要本地使用时，可执行 `npm link` 后运行安装器。Pi 也可在仓库根目录执行 `pi install .`。

[CI 工作流](../../../.github/workflows/validate.yml)包含 Node.js 18、20 的 CLI 检查和 Node.js 22.19.0 的完整检查。`npm run check` 包含测试套件。徽章链接到远程 CI 状态。

欢迎通过 [Issues](https://github.com/SSBun/csl-agent-kit/issues) 报告问题，附宿主、版本、复现步骤和脱敏输出，也可提交 Pull Request。修改技能包时，遵循 [AGENTS.md](../../../AGENTS.md) 并运行对应的技能质量检查。品牌素材由仓库内可编辑 SVG 构成，未引入第三方品牌图形。

## 许可证

[MIT](../../../LICENSE) · © 2026 CSL。第三方导入技能的来源及许可证以各叶子目录的 `.repository.json` 和相关许可文件为准。
