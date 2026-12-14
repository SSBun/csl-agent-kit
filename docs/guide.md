# 配置与进阶使用

[返回项目首页](../README.md)

本文补充安装选项、规范入口和 Pi 常用功能。具体技能行为以对应 `SKILL.md` 为准，持久数据位置以[统一存储规范](storage.md)和实际读写方为准。

## 源码检出与技能安装

> 以下是拆分后的安装方式预览。当前分支仍随包提供开发和领域技能，无需额外安装。独立的 CSL Skills 仓库需要访问权限。

本仓库的 `skills/meta/` 是随包分发的普通目录，保留 Task、Agent、archive、skill-quality、任务共享库及内置 SOP。源码检出不需要 Git 子模块。核心扩展与 Hooks 直接读取本包资源，无需独立的 CSL Skills 仓库。

`dev/` 和 `domain/` 的 14 个非核心 Skill 在独立的 `csl-skills` 仓库维护。需要它们时，在该仓库执行 `npm ci` 和 `npm run install:skills`。默认安装到 Pi；用 `-- --target agents` 选择 Codex／Cursor，用 `-- --target claude` 选择 Claude Code。两个项目分别安装和更新。

内置 `inner:code-inline-review-commit` Hook 及其专用薄入口已移除。独立的 `commit-guard` Skill 仍可手动使用。

## 安装选项

```bash
csl-agent-kit install --target cursor,codex-plugin
csl-agent-kit install --all --dry-run
csl-agent-kit install --all --json
csl-agent-kit install --yes
```

`--target` 指定集成，`--all` 选择全部安装器目标，`--yes` 无交互选择默认目标。默认目标不等于所有宿主；Claude Code 使用首页列出的插件市场入口。

交互确认的选择保存在 `~/.csl-agent-kit/install-selection.json`；设置了 `CSL_AGENT_KIT_HOME` 时使用对应数据根。显式 `--target`、`--all`、`--yes` 是一次性选择，不改写该记录。默认人类输出展示详细进度，`--verbose` / `-v` 保持兼容；`--no-color` 或 `NO_COLOR=1` 关闭颜色，JSON 输出不含颜色。旧 `scripts/install.sh` 仅转发参数给 npm CLI。

安装器会调整宿主文件与注册。Codex 默认目标为 `csl-agent-kit@csl-agent-market`，插件同时包含共享技能与 `hooks/hooks.json`；安装成功后会清理仍指向本包技能树的旧 CSL 符号链接，包括失效链接，保留普通文件、目录和外部链接。先用 `--dry-run` 核对动作。旧 `csl@CSL` 和 `csl@csl` 注册也由安装器处理。

使用 Agent Skills CLI 安装全部或指定技能：

```bash
npx skills add SSBun/csl-agent-kit --all -a cursor -g -y
npx skills add SSBun/csl-agent-kit --skill task-grill -a cursor -g -y
npx skills list -g -a cursor
npx skills update -g -y
npx skills remove task-grill -g -a cursor -y
```

本地开发可从仓库根目录执行 `npx skills add . --all -a cursor -g -y`。不要同时启用多个来源的同名技能。

## 规则、SOP 与 Hook

| 内容 | 权威入口 | 作用 |
| --- | --- | --- |
| Agent Rules | [agent-rules](../skills/meta/agent-rules/SKILL.md) | 内置、用户、项目三层持久规则。 |
| SOP | [agent-sops](../skills/meta/agent-sops/SKILL.md) | 按适用场景读取的流程与规则；同名时项目优先于用户，用户优先于内置。 |
| Agent Hooks | [agent-hooks](../skills/meta/agent-hooks/SKILL.md) | 在支持的生命周期事件注入提示或执行脚本。 |
| Task 确认偏好 | [task-mode](../skills/meta/task-mode/SKILL.md) | 会话、项目、全局逐层覆盖；默认 `confirm`。 |

用户 Rules 位于 `<data-root>/agent-rules.md`，项目 Rules 位于 `.csl-agent-kit/agent-rules.md`；项目 `AGENTS.md` / `CLAUDE.md` 仍由宿主读取，不属于该 Rules 系统。用户 SOP 位于 `<data-root>/sops/`，项目 SOP 位于 `.csl-agent-kit/sops/`。跨会话指令可通过用户数据根 `hooks/` 中的 `session-start` Prompt 规则持久化。

Codex 与 Claude Code 在 `SessionStart` 注入相关上下文，Pi 在每轮重新构建；Cursor 当前不支持这套 Prompt 注入。内置 `inner:csl-agent-kit-contract` 默认启用，用于任务路由、目标对齐、验证等约定。Hook 可通过 Agent Hooks 管理，当前 CLI 子命令以其技能说明为准，不假设所有技能名称都有对应顶层 CLI 命令。

Task 的计划、执行日志、验收证据和审查记录留在任务中；长期 Topic 保存共享规格；Memory 保存跨任务可复用的当前知识。Topic 关联不代表执行授权，完成成员任务也不会自动归档 Topic。

## Pi 资源与命令

在本地仓库执行 `pi install .` 可安装开发副本。包声明共享 `skills/`、`pi/extensions/` 与 `prompts/`；原生技能入口为 `/skill:技能名`，技能命令扩展还提供部分短别名。以下命令依赖对应扩展已加载：

| 入口 | 用途 |
| --- | --- |
| `pi config` / `pi config -l` | 管理全局或项目级技能与扩展启用状态。 |
| `/csl-settings` | 配置审查模型、思考强度、Task 确认偏好。 |
| `/task-mode` | 查询或修改确认偏好。 |
| `/tasks` / `/task-focus` | 查看任务与当前会话关注。 |
| `/preset` / `/preset list` | 选择模型与思考强度预设。 |
| `/quick <prompt>` | 用 `quick` 预设执行一次请求后恢复原模型。 |
| `/fast status` / `/fast` | 查询或选择 OpenAI Codex 请求速度档位。 |

初次安装或更新扩展后执行 `/reload`；这不会下载新版插件，也不能保证旧模块缓存全部刷新。Memory 格式升级涉及旧 writer 时，遵循 [Memory 文档](memory.md) 的退出与重启边界。

### 审查设置与确认偏好

`/csl-settings` 选定值后自动保存。用户数据根的 `settings.json` 可包含：

```json
{
  "review": {
    "model": "provider/model-id",
    "thinking": "medium"
  }
}
```

未配置字段继承新审查启动时父会话的模型与思考强度；`off` 是明确关闭思考。不要给 `review.model` 添加思考后缀。Pi 的 CSL 审查流程用只读 `csl_review_config` 解析启动参数；它不会自行启动 Reviewer，也不拦截所有子 Agent 调用。解析失败应处理错误，不静默改模型。

```text
/task-mode session solo
/task-mode project solo
/task-mode global confirm
/task-mode project inherit
```

优先级为会话、项目、全局、默认 `confirm`。`inherit` 删除该层覆盖。SOLO 仍保留任务记录、验证、必要审查及实际授权边界。配置损坏时回退确认并报告错误。跨宿主也可显式调用 [task-mode](../skills/meta/task-mode/SKILL.md)；新技能能否被发现取决于已安装插件版本与加载状态。

### 模型预设与请求速度

预设存于 `~/.pi/agent/presets.json`，每次调用重新读取：

```json
{
  "quick": {
    "provider": "provider-name",
    "model": "model-id",
    "thinkingLevel": "off"
  }
}
```

替换为实际可用的 Provider 与模型。`/preset quick` 切换预设；`/quick <prompt>` 临时执行后恢复原模型与思考强度。

```text
/fast
/fast on
/fast ultrafast
/fast off
/fast toggle
/fast status
```

Fast 扩展仅处理 `openai-codex` 的兼容模型；Ultrafast 的模型、账号权益和额度要求更严格。显示请求档位不代表服务端已经确认，也不代表剩余额度或实测扣费。实际条件以 Provider 与当前扩展源码为准。设置保存在 Pi 数据目录的 `csl/openai-codex-fast.json`，遵循 `PI_CODING_AGENT_DIR`。

### ANSI 字符输出

包内 `csl-ansi.ts` 注册 `render_ansi`，接受真实 ESC 字符组成的 SGR 样式字符串。JSON 中可用 `\u001b` 表示 ESC，但不能将字面量 `\\x1b` 当作 ESC。支持颜色与常见文字样式，不支持光标控制、OSC、剪贴板、Tab 或 CR；最大 32 KiB、200 行。窄终端可能裁切，非 TUI 客户端接收纯文本。

如曾独立安装同名工具扩展，在 `pi config` 中禁用旧副本，再启用包内扩展并 `/reload`，避免重复注册。

## 第三方技能与仓库结构

[第三方技能整合流程](../.agents/skills/integrate-third-skills/SKILL.md)只属于当前项目，不随共享技能、Codex 插件或 Pi 命令分发。第三方叶子技能的 `.repository.json` 保存来源、路径、ref、commit 与许可证；更新前先比较本地改写。

从仓库根目录执行只读检查：

```bash
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js status
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js diff SKILL_NAME
node .agents/skills/integrate-third-skills/scripts/third-party-skills.js diff SKILL_NAME --patch
```

检查会在临时目录检出上游并在结束后清理，不更新本地技能或用户技能目录。

| 路径 | 职责 |
| --- | --- |
| `skills/` | 跨宿主共享技能及随包资源。 |
| `skills/meta/csl-tasks/shared/` | 任务状态、证据与关联的共享核心。 |
| `bin/` | npm CLI、Memory 运行时及其他命令实现。 |
| `pi/` | Pi 扩展与辅助模块。 |
| `.claude-plugin/`、`.cursor-plugin/`、`.codex-plugin/` | 各宿主插件清单。 |
| `.agents/plugins/` | Codex 仓库市场入口。 |
| `.agents/skills/` | 当前仓库的项目本地技能。 |
| `commands/`、`hooks/`、`prompts/` | 命令、生命周期 Hook 与提示模板。 |
| `docs/` | 用户指南、设计资料及品牌资源。 |

Claude 专用命令还包括 `/csl:sop-activate` 与 `/csl:doc-sync`。已移除的 `passing`、`receiving` 不再分发。数据迁移、Task 证据快照和审查报告的完整命令应查阅各技能，不在首页重复维护内部协议。
