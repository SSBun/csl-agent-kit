---
legacy: true
task_id: extract-csl-skills-repository
reason: historical
source_sha256: b11c95b1ab19d80049b1a5a7bb32a2923895e4f197b70675ecd0d794ef9c4c4a
---

# 拆分 CSL Agent Kit 内置技能到 csl-skills

**归档原因**　历史导入记录　·　**原状态**　Blocked (2026-12-11 23:17)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/extract-csl-skills-repository/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/extract-csl-skills-repository/original.md)

```
# 拆分 CSL Agent Kit 内置技能到 csl-skills

| Field | Value |
| --- | --- |
| Status | Blocked (2026-12-11 23:17) |
| Artifacts | [Artifacts](../artifacts/extract-csl-skills-repository/) |
| Kind | Task |

## Target
- [x] T1: 在 personal 目录下建立 csl-skills Git 仓库，迁入 CSL Agent Kit 当前全部 30 个内置 Skill（包括 Task、Hooks、Guard 等核心 Skill）及其所需资源。
- [x] T2: 新仓库提供 TypeScript 安装入口和使用说明，用户可为支持的宿主一次安装整套 Skill。
- [x] T3: CSL Agent Kit 改为从新仓库获取技能，现有安装入口及核心工作流仍能找到所需资源。

## Plan

保留完整 Skill 目录结构，在 `csl-skills` 创建初始提交。将 Agent Kit 的原目录改为固定提交的 Git 子模块，保留安装和运行路径。验证独立安装器、npm 打包、核心资源路径和本机子模块来源。

## Decisions

技能和共享资源在新仓库内保留 `dev/`、`domain/`、`meta/`。安装器默认注册 Pi，通过可选目标为 Codex、Cursor 或 Claude Code 安装用户级 Skill 链接。新 Git 仓库只建在本机，Agent Kit 的子模块保留同组织兄弟仓库的相对 URL，本机暂用现有独立仓库路径。

## Execution Log

### 001 — 接受目标并建立独立仓库

用户确认迁移含核心 Skill 的全部 30 项。发现 Agent Kit 的 Pi、Hook、插件和 Task CLI 均依赖当前内部路径，因此选用保留 `skills/` 路径的 Git 子模块。已在本机创建 `csl-skills`，复制 159 个当前文件并先行核对字节。现有活跃改动和四份未跟踪协议随原文保存。目标 GitHub 仓库目前无法读取。

### 002 — 验证首次安装

独立脚本通过 TypeScript 检查。隔离用户目录中完成 Pi 注册、Claude 和共享目录各 30 条链接，重复安装复用原链接。逐包 `skill-quality` 为 20 通过、10 条原有上下文预算警告、零失败。

### 003 — 接入 Agent Kit 并核验本机交付

切换前发现 Guard 的两份文件在复制后又被修改，将最新内容迁入新仓库并再次检查 Guard Skill。对子模块候选逐字节核对全部 159 个原始文件和执行权限，通过后切换。原目录保存在旧仓库 Git 元数据下作为恢复副本。Agent Kit 子模块与独立仓库同为 `6099c46489c1ad9008b197271e244a1982624139`，独立仓库工作树干净。

新副本完成离线 `npm ci`、类型检查、安装预览、同名冲突保护和全量安装。Pi 加载器发现 30 个唯一 Skill。Agent Kit 的全宿主安装预览、内置 Hook 查询、Task CLI 与 SOP 发现正常。实际 tarball 含 30 项和共享运行资源。Git 子模块在隔离 Git 目录中从本机仓库初始化成功。Codex、Cursor 和 Claude Code 未启动宿主实测，仅核对安装链接或预览。未运行测试套件，也未发布远端。

## Task Summary

**独立 Skill 仓库** [csl-skills](../../../../csl-skills/) 接收全部内置 Skill、共享资源和许可证，提供 TypeScript 安装器、安装说明和行为回归检查。

**Agent Kit 集成** [项目根目录](../../..) 改用固定提交的 Git 子模块，调整打包检查、CI 检出和安装文档，沿用既有技能路径。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 子模块固定代码版本并保留现有宿主路径。安装器复用 Pi 原生注册和本地目录链接。 | 两个仓库需协调更新子模块引用。 |
| 稳定性 | A | 干净副本验证安装、冲突保护和 Pi 发现。旧入口验证了核心 CLI、Hook 清单、SOP 和实际打包内容。 | 其他宿主未做真实运行验证，远端检出待新仓库可访问。 |
| 完整性 | A | 30 项和 159 个迁移文件都已检查。安装脚本及本机兼容路径已交付。 | 仍需独立审查，正式远端分发未发布。 |

## Block

- Reason: 分发与多宿主改动需要独立只读审查，当前会话无可调用、可限制为只读的新鲜子 Agent。未发起审查。
- Unblock when: 当前结果可交给一个工具权限实际为只读的独立审查 Agent，并按当前提交及验证证据完成审查。

## Result

- T1: 本机 csl-skills Git 仓库已创建，6099c46489c1ad9008b197271e244a1982624139 收纳全部 30 个 Skill；159 个源文件、执行权限及共享资源已核对。
- T2: 从干净副本离线 npm ci 与 tsc 检查通过，预览无写入，同名冲突不覆盖文件，Pi 原生加载器发现 30 项，两个用户目录安装目标各得到 30 条有效链接。
- T3: 本机可从子模块重新初始化固定提交，安装预览、Task CLI、内置 Hook、SOP 发现均成功，实际 npm 包包含全部 30 项和共享资源。远端与其他宿主真实运行未验证。
- Review gate: Required — 双仓库版本绑定及跨宿主迁移需独立审查。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 两个 Git 仓库的版本绑定、分发与多宿主加载，需要独立验证迁移完整性和兼容路径。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/extract-csl-skills-repository/evidence/226ebcc7b464726e8af1f0510a75dd3467d12e5d4eb6924fcaf06a88bce41d52.json#226ebcc7b464726e8af1f0510a75dd3467d12e5d4eb6924fcaf06a88bce41d52
- Evidence: 三个 Target 的本机核验结果。子模块 Gitlink 和新仓库 HEAD 同为 6099c46489c1ad9008b197271e244a1982624139。
- Task fingerprint: 61d01b97c607ecce9e882a96bcd6f126bb1c3f7ae3be9ceb89356bf4b77eba12
```

## 目标

```
[
  {
    "id": "t1",
    "description": "在 personal 目录下建立 csl-skills Git 仓库，迁入 CSL Agent Kit 当前全部 30 个内置 Skill（包括 Task、Hooks、Guard 等核心 Skill）及其所需资源。"
  },
  {
    "id": "t2",
    "description": "新仓库提供 TypeScript 安装入口和使用说明，用户可为支持的宿主一次安装整套 Skill。"
  },
  {
    "id": "t3",
    "description": "CSL Agent Kit 改为从新仓库获取技能，现有安装入口及核心工作流仍能找到所需资源。"
  }
]
```
