---
legacy: true
task_id: decouple-csl-skills
reason: historical
source_sha256: 21d754cdb08bb7277bbac541c8639841af4ea1d2f39d30a0018a3a8991dc9c2d
---

# 移除 CSL Skills 子模块并解除仓库耦合

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-12 18:16)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/decouple-csl-skills/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/decouple-csl-skills/original.md)

```
# 移除 CSL Skills 子模块并解除仓库耦合

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-12 18:16) |
| Artifacts | [Artifacts](../artifacts/decouple-csl-skills/) |
| Kind | Task |

## Scope

仅将 dev／domain 的非核心 Skill 保留在独立 csl-skills 项目；Agent Kit 恢复并保留 skills/meta 的 Task、Agent、archive、skill-quality 和运行资源。撤销 CSL_SKILLS_ROOT 方案，核心维持原本本地调用方式。按用户最新指令移除内置 commit guard Hook，其余 Hook 保持原实现。

## Plan

1. 已恢复本仓库 skills/meta 与原核心运行入口，删除外部根目录适配器。
2. 已删除内置提交 Hook、薄入口及旧 Hook 专用测试入口，独立 commit-guard 文档改为显式手动检查。
3. 已将核心来源迁回 Agent Kit，独立 csl-skills 仅保留 14 个 dev／domain 技能；恢复核心注册并修正 CI、文档及安装器。
4. 已完成可独立运行的检查，剩余为具备工具能力后的 R2 独立审查与最终验证。未运行测试套件。

## Decisions

用户最终明确：仅移出非核心技能，Task 和 Agent 核心保留旧实现。展示的目录范围为 dev／domain 移出、meta 整体保留。用户随后明确要求删除内置 commit guard Hook，解除其对外部 dev/commit-guard 的运行依赖。CSL_SKILLS_ROOT 及新运行时拆分方案作废。

## Execution Log

### 001 — 版本核对与迁移

独立仓库与子模块版本不同。已迁移 agent-hooks 和 agent-sops 的八个缺失或较新文件，保留独立 Guard 说明。skill-quality 检查 agent-sops 通过；agent-hooks 仅有 2034 token 上下文预算警告，无失败。

### 002 — 解耦实现与自检

已移除 skills 子模块、空 .gitmodules、skills.zip 和子模块完整性检查。npm、Claude、Codex、Cursor 不再声明 Skill。共享入口统一通过 bin/skill-runtime.js 和 CSL_SKILLS_ROOT 解析；已更新生命周期 Hook、Pi 消费方、测试源码的外部路径、CI 及使用文档。旧链接清理仅匹配原 Agent Kit 的 skills 路径，不删除独立仓库的安装链接。

安装器 --all --dry-run --json 返回三项成功；npm pack --dry-run --json 列出 61 个文件，Skill 文件为零。五个修改后的 Pi 模块在指定独立仓库时成功导入；外部 agent-hooks CLI help 可读取；未设置 CSL_SKILLS_ROOT 时返回明确错误。JSON／YAML 解析、JS／MJS 语法、两个仓库 diff --check 均通过。未运行测试套件或真实宿主生命周期验证。

当前宿主工具集中没有可启动全新只读 Reviewer 的 subagent 工具。此次涉及多宿主生命周期共享依赖及 SOP／Hook 更新，需要 R2 独立审查；已完成可独立执行的实现与检查，不能用自检替代该审查。

### 003 — 用户纠正运行时边界

用户明确要求 csl-skills 为独立项目／插件，否定 CSL_SKILLS_ROOT 方案。当前入口核对表明 Agent Kit 仍读取 Skill 包内的 Task、Hooks、SOP 脚本和 Skill 命令目录。T1 的历史证据仅证明文件与分发拆分，不证明运行时隔离；新增 T2 记录纠正后的目标。原独立审查义务保留。

### 004 — 核心范围与内置 Hook 修订

用户要求保留 Task／Agent 旧实现，仅移出非核心技能，并明确删除内置 commit guard Hook。恢复实现阶段的工作，独立审查能力缺失继续作为后续完成门禁，不清除 Required 义务。已核对上一轮快照无漂移；并行任务的 pi/lib/guard-messages.ts 与独立任务记录不在本任务修改范围。

### 005 — 恢复核心并移除内置提交 Hook

已将 122 个核心文件放回 skills/meta，保持原本本地调用实现。与原提交逐文件比较，仅 Guard 的两份已有文档、agent-hooks 的相关说明和已删除的两份提交 Hook 文件不同。Guard 文档沿用独立仓库已有版本，未改变运行代码。确认核心文件完整保留后，移除了独立仓库的 meta 副本，安装器和 Pi manifest 只分发 dev／domain 的 14 个技能。

内置 code-inline-review-commit 规则及 check-code-review-commit.js 薄入口已删除。真实 Agent Hooks CLI 的内置清单剩余 11 项，没有该 ID；其余 Hook 源码未改。独立 commit-guard 检查器保持原代码，只将说明、边界和触发用例改为显式手动检查。旧 Hook 专用测试与 npm 入口随之删除。

### 006 — 当前版本验证

安装预览三项目标成功；Agent Kit 打包清单含 16 个核心 Skill，非核心文件为零；独立安装器预览选择 14 个技能。实际 npm 包解压至临时目录，无 CSL_SKILLS_ROOT、无同级独立仓库时，CLI 安装预览与五个核心 Pi 模块加载成功。JSON／YAML 解析、JS／MJS 语法、独立安装器 tsc 和两个仓库 diff --check 通过。

独立技能脚本另有 mqtt／classic-level 动态导入，已将这两项运行依赖及其锁文件归入独立项目，避免非核心脚本继续借用 Agent Kit 的依赖。离线锁文件解析缺少 mqtt 缓存，随后正常解析锁文件成功；未执行远程业务 API。

skill-quality 全量检查覆盖恢复的核心及项目本地包：9 个通过、8 个仅上下文预算警告、零失败；独立 commit-guard 修改包单独通过。警告保留必要的工作流说明，不删减规范规避预算。未运行单元测试／测试套件、真实宿主生命周期或远端 CI；无当前只读 Reviewer 调度工具，原 Required 审查义务保留。

## Task Summary

**仓库与分发**：[项目根目录](../../..) 移除原子模块和旧压缩包，将 16 个核心及配套 Skill、共享库与内置 SOP 以普通 skills/meta 目录保留；只移出 14 个 dev／domain 技能，恢复原核心注册与本地调用。删除此前新增的外部根目录变量方案。

**内置 Hooks**：[agent-hooks](../../../skills/meta/agent-hooks) 删除内置提交保护规则及专用薄入口，保留其他 Hook 的原实现；同步移除旧 Hook 专用测试和 npm 脚本。

**独立 CSL Skills**：[csl-skills](../../../../csl-skills) 保留 14 个非核心 Skill，核心文件迁回 Agent Kit；独立安装器和 Pi manifest 不再分发核心技能，运行依赖及锁文件归独立项目所有。commit-guard 作为手动检查 Skill 保留，并修正相关文档。

**验证与文档**：[指南](../../../docs/guide.md)、[工作流](../../../.github/workflows/validate.yml) 与技能别名验证源码按核心／非核心边界调整；未触碰并行任务的 Guard 消息时间戳实现或任务记录。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | A | 恢复原本本地调用，无新运行时抽象或 npm 依赖；移除内置规则即切断非核心检查器依赖。 | 双仓库迁移涉及来源与安装配置，需核对两边共同发布。 |
| Stability | B | 实际隔离打包加载、原核心源代码比较、内置清单、类型／语法／质量门禁均通过。 | 未执行真实宿主生命周期；旧会话可能缓存此前加载的 Hook，需重新加载。 |
| Completeness | B | 核心恢复、非核心独立、内置提交 Hook 移除及配置文档均已实现。 | 强制独立审查缺少调度工具，未提交／推送或验证远端 CI，不能关闭任务。 |
## Block

- Reason: 当前工具集中没有可启动全新只读 Reviewer 的 subagent 工具，不能完成既有 R2 Required 独立审查。当前实现和自检已完成，未将自检当作独立审查。
- Unblock when: 在具备全新只读 Reviewer 调度能力的会话中核对最新快照与外部来源摘要，恢复本任务并执行 task-review；处理发现后完成最终验证。

## Target
- [x] T1: csl-skills 独立维护 dev／domain 非核心技能，不作为 Agent Kit 子模块；两个项目分别安装与分发各自技能。
- [x] T2: 非核心 dev／domain 技能独立维护；Agent Kit 恢复保留 meta 核心及旧调用实现，无需 csl-skills 仓库或 CSL_SKILLS_ROOT 即可安装和运行核心能力，相关注册、CI 与文档符合该边界。
- [x] T3: 内置 code-inline-review-commit Hook 及其专用薄入口已移除，Agent Hooks 的内置发现不再包含该提交拦截器，其余 Hook 维持原实现。

## Result

- T1: 当前 csl-skills 安装器和 Pi manifest 仅包含 dev/domain 的14个技能；meta核心文件已保留到 Agent Kit 并移除外部副本。Git子模块配置及旧压缩包已删除，两个项目分开安装，无新源码路径依赖。
- T2: Agent Kit npm预览包含16个核心Skill、零非核心文件；原核心入口已恢复。实际npm包在无外部根目录变量且无同级csl-skills的临时目录中，CLI安装预览与5个Pi模块加载成功；核心运行代码对比原固定提交保持一致。
- T3: code-inline-review-commit.md和check-code-review-commit.js已移除；真实Agent Hooks CLI的inner清单剩11条，没有inner:code-inline-review-commit，其余Hook源码保持原样。独立手动检查器保留，未验证旧会话缓存刷新。
- Review gate: Required — 当前缺少全新只读Reviewer调度工具，不能将自检替代独立审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 恢复核心普通目录并将非核心来源迁出，移除内置提交Hook，涉及双仓库安装与分发边界；保留既有独立审查义务。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/decouple-csl-skills/evidence/35d1367fc59e55376f37e6a53cab6bce97be924769d0dad463139bcbc8c12368.json#35d1367fc59e55376f37e6a53cab6bce97be924769d0dad463139bcbc8c12368
- Evidence: Execution Log 005/006、当前Result及evidence/core-restoration.json，含122个核心文件与130个外部变化摘要；真实打包隔离加载、Hook清单、类型/语法/Skill质量检查通过。
- Task fingerprint: 63ba7de5b7cce52b15ec8f254be1ae9751f505e1a6f311711b52e4782eab40e0
```

## 范围

```
仅将 dev／domain 的非核心 Skill 保留在独立 csl-skills 项目；Agent Kit 恢复并保留 skills/meta 的 Task、Agent、archive、skill-quality 和运行资源。撤销 CSL_SKILLS_ROOT 方案，核心维持原本本地调用方式。按用户最新指令移除内置 commit guard Hook，其余 Hook 保持原实现。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "csl-skills 独立维护 dev／domain 非核心技能，不作为 Agent Kit 子模块；两个项目分别安装与分发各自技能。"
  },
  {
    "id": "t2",
    "description": "非核心 dev／domain 技能独立维护；Agent Kit 恢复保留 meta 核心及旧调用实现，无需 csl-skills 仓库或 CSL_SKILLS_ROOT 即可安装和运行核心能力，相关注册、CI 与文档符合该边界。"
  },
  {
    "id": "t3",
    "description": "内置 code-inline-review-commit Hook 及其专用薄入口已移除，Agent Hooks 的内置发现不再包含该提交拦截器，其余 Hook 维持原实现。"
  }
]
```
