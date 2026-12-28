<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="CSL Agent Kit 的 C 形模块标志，连接技能与工作流">

# CSL Agent Kit

*即使我不再亲手写每一行代码，我依然需要了解自己的项目里正在发生什么。*

**跨会话掌握每项工作的进展。**

CSL Agent Kit 仅支持 Pi，提供任务管理、子代理协作、独立审查、记忆、规则与会话监督。

[![npm 版本](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 或更高版本](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![许可证 MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[快速开始](#快速开始) · [技能目录](#技能目录) · [配置指南](../../../docs/guide.md) · [问题反馈](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · **简体中文** · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 三个任务，哪一个在等你？

昨天你决定保留原有的 JSON 输出。今天在同一项目的新会话里打开 `/tasks`，两个任务都显示阻塞。看过详情，你只需要做一个决定。

| 示例任务 | 状态 | 下一步 |
| --- | --- | --- |
| `api-fields` | 阻塞 | 决定 CSV 列顺序用 `id,name` 还是 `name,id`。 |
| `csv-export` | 阻塞 | 等待列顺序确定。动手前回看保留 JSON 的决定。 |
| `fix-label` | 进行中 | 可以独立继续修正文案。 |

[复现这三条示例记录，无需调用模型](../../three-tasks.md) · [从源码安装（英文）](../../release-candidate.md)

<details>
<summary>提示词示例与 CLI 帮助</summary>


```text
请使用 task，为这项需求准备实施方案，暂不修改产品代码。
请用 task 审查当前改动，只报告问题，不修改文件。
请用 agent-rules 列出适用于这个项目的规则。
```

这些是调用示例，具体回答由宿主与模型生成。下面是 CLI 的帮助输出，省略了版本更新提示和颜色。

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## 快速开始

**先核对版本**。本文介绍源码版。运行 `npm view @ssbun/csl-agent-kit version` 查看发行版本。npm 5.0.0 缺少 Guard、Memory、Settings 和 Subagent 扩展。[源码安装与首次体验（英文）](../../release-candidate.md)

源码版默认启用记忆。在受支持的 macOS 和 Linux 上，安装时或首次项目会话可能下载约 639 MB 的模型。记录以明文保存在本地，可见对话和项目证据可能发给配置的模型服务商。安装和运行 Pi 时均设置 `CSL_MEMORY_ENABLED=0` 可关闭记忆。只关闭向量嵌入用 `CSL_MEMORY_EMBEDDING=0`。额外模型调用可能收费。

试着让 Pi 只规划 CSV 导出并记录保留 JSON 的决定。在同一项目的新会话打开 `/tasks`，找回任务并查看进度和决定。

请先安装 Pi。CLI 需要 Node.js 18 或更高版本，持久化子代理建议使用 Node.js 22.19+。

### 源码版 · 体验示例

按[双会话体验指南（英文）](../../release-candidate.md)安装本地源码，体验期间关闭记忆。

### npm 发行版

先预览安装动作。即使指定 `--dry-run`，`npx` 仍可能下载包并运行安装脚本。

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

在 Pi 中直接安装。

```bash
pi install npm:@ssbun/csl-agent-kit
```

在 Pi 中执行 `/reload`，然后试用 `/skill:task`。

需要反复使用 CLI 时，可全局安装。

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm 包与当前源码可能处于不同版本。徽章显示 npm 发布版本，本页所述功能可能需要更新的源码。变更见 [CHANGELOG](../../../CHANGELOG.md)。

核心技能无需安装 CSL Skills。如需额外的开发和领域技能，请按该仓库的说明单独安装。其安装器要求 Node.js 22.18 或更高版本，Pi 用户还需安装 Pi CLI。 [安装指南](../../guide.md#源码检出与技能安装)

## 能解决什么问题

| 场景 | 能力 | 使用结果 |
| --- | --- | --- |
| 规划变更 | `task`, `task-grill` | 在修改代码前明确预期结果，厘清待定事项。 |
| 执行任务 | `task` | 执行单个任务或按顺序协调多个任务，保存进度以便日后接续。 |
| 让多个任务遵循同一约定 | `task`, `agent-rules`, `agent-sops` | 维护长期规格、持久规则和按场景加载的流程规范。 |
| 审查改动 | `task` | 只报告问题，不修改文件。 |

任务流程区分先规划、执行一个结果和管理多个结果。默认确认模式会在非平凡实施前展示目标。SOLO 在用户授权范围内减少框架内的重复确认。审查按实际风险分级。复杂或高风险任务必须独立审查。审查无法完成时，应重试或保持任务阻塞。

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Session Guard 指南](../../../pi/GUARDS.md)

## 技能目录

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| 分类 | 技能 |
| --- | --- |
| 任务与主题 | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| Agent 工具 | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| 辅助工具 | [archive](../../../skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme) 另提供 14 个技能，包括 `repo-map`、`bug-fix` 和 `git-conflict`，需单独安装。内置提交拦截 Hook 已移除，仍可手动运行该集合中的 `commit-guard`。 **私有仓库，需访问权限**。

## 常用配置

在已加载扩展的 Pi 中运行以下命令。

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` 管理审查模型、思考强度和任务确认偏好。默认审查模型与思考强度继承父会话。`solo` 修改当前项目的持久偏好，`inherit` 移除项目覆盖。这些 Pi 命令依赖对应扩展。

用户数据根默认是 `~/.csl-agent-kit/`，可通过 `CSL_AGENT_KIT_HOME` 指定。项目级数据目标根是 `.csl-agent-kit/`。迁移旧工作区前，先核对实际读写方支持，再通过 [docs/storage.md](../../../docs/storage.md) 显式迁移。

详见[配置指南](../../../docs/guide.md)和[统一存储规范](../../../docs/storage.md)。

## 支持范围与限制

- `archive` 可保存当前 Pi 会话中选定的消息。`agent-guard` 需要 Pi 的 Guard 扩展。
- 更新后按宿主要求重载。已运行的会话可能仍使用缓存的技能或扩展。
- 模型和外部服务可能需要单独的凭据或额度。安装本包不会授予访问权限。
- 语言切换适用于项目 README。软件界面和专题文档的可用语言各有不同。
- [GitHub 分享图](../../assets/github-preview.png) · [可编辑 SVG](../../assets/github-preview.svg) · [中英文推广资料](../../press-kit.md)

## 文档导航

| 想做什么 | 文档 |
| --- | --- |
| 选择安装方式、配置规则或使用 Pi 扩展 | [配置指南](../../../docs/guide.md) |
| 理解数据位置与迁移边界 | [统一存储规范](../../../docs/storage.md) |
| 管理长期主题及共享规格 | [Topic 契约](../../../skills/meta/task/references/operations.md) |
| 创建或管理自动化 Hook | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [设计说明](../../../docs/rfcs/agent-hooks.md) |
| 检查第三方技能源与上游更新 | [本仓库的第三方技能整合流程](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 了解版本变化 | [CHANGELOG](../../../CHANGELOG.md) |

## 开发与贡献

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

以上命令检查 CLI 语法并预览安装，不安装宿主集成。需要本地使用时，可执行 `npm link` 后运行安装器。Pi 也可在仓库根目录执行 `pi install .`。

[CI 工作流](../../../.github/workflows/validate.yml)包含 Node.js 18、20 的 CLI 检查和 Node.js 22.19.0 的完整检查。`npm run check` 包含测试套件。徽章链接到远程 CI 状态。

欢迎通过 [Issues](https://github.com/SSBun/csl-agent-kit/issues) 报告问题，附宿主、版本、复现步骤和脱敏输出，也可提交 Pull Request。修改技能包时，遵循 [AGENTS.md](../../../AGENTS.md) 并运行对应的技能质量检查。品牌素材由仓库内可编辑 SVG 构成，未引入第三方品牌图形。

## 许可证

[MIT](../../../LICENSE) · © 2026 CSL。第三方导入技能的来源及许可证以各叶子目录的 `.repository.json` 和相关许可文件为准。
