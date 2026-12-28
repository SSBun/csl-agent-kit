---
legacy: true
task_id: localize-project-readme
reason: historical
source_sha256: c753b414f189b9c717691f62e6228db013df0078a235a7a4f396153d94b6944d
---

# 交付十种语言的项目 README

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 18:07)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/localize-project-readme/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/localize-project-readme/original.md)

```
# 交付十种语言的项目 README

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 18:07) |
| Kind | Task |

## Target
- [x] T1: 项目 README 提供十种完整且事实一致的语言版本，英文作为 GitHub 首页，现有简体中文版保留且可直接访问。
- [x] T2: 所有版本的首屏均提供可相互跳转的语言导航，安装命令、图片、文档入口和已知限制保持一致。
- [x] T3: 仅提交 README 本地化改动，推送并核验远端 origin/main。

## Scope

主 README 和九个翻译页面。沿用现有 Logo 和分享封面，保持专题文档、运行时和远端设置不动。

## Plan

1. 统一完整正文及九种译文，检查目录、命令、语言切换、链接和图片。
2. 仅提交十份 README，快进推送并在 GitHub 回查公开渲染及远端提交。

## Execution Log

### 001 — 目标确认与发布基线

用户确认十种完整 README、英文默认首页和推送范围，并询问分享图。现有 1280 × 640 PNG 与 SVG 已在远端，GitHub 页面仍显示默认 Open Graph 图片。远端主线缺少新 Task 技能名对应入口及 Guard 实现，主 README 的目录和版本提示需要按公开分支标明。

### 002 — 暂存并核对十种语言

英文作为根 README，简体中文和其余八种翻译放入 `docs/i18n/`。十份文件均保留完整章节、九枚徽章及共享品牌素材，文档清单链接到当前主线入口。标注 `task-execute`、`task-topic` 需对应工作流更新，Guard 需加载相应扩展。暂存树验证十份 Markdown、90 个语言切换链接和 700 个相对链接或锚点。CLI 帮助调用、语法检查及安装预览已成功，无真实安装。

### 003 — 推送并核对 GitHub 页面

提交 `a3ac1a0de69c8b4d4f3b35d857f5cf236ff03408` 仅含十个 README 文件，已快进推送，远端 `refs/heads/main` 回查一致。GitHub 首页返回英文正文，另九份页面均返回完整 Markdown 渲染，核对语言切换、锚点、表格、代码块及 Logo。远端 PNG 与已提交文件字节一致，尺寸为 1280 × 640。GitHub 仍使用默认 Social preview。未跑测试套件或逐页查看深浅主题，也未改仓库设置。

## Task Summary

**项目文档**更新了[英文首页](../../../README.md)，并在[多语言 README 目录](../../../docs/i18n/)补齐另外九种语言。十个页面统一语言切换顺序、章节、命令和品牌素材，已推送至 `origin/main`。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | S | 只提交十份 README，复用已发布的图片和指南。 | 完整译文需要后续一起维护。 |
| 稳定性 | A | 对照命令、现有分支和暂存树，核对 700 个相对链接或锚点，回查 GitHub 十个渲染页面。 | 未逐页检查深浅主题视觉或做真实安装，旧归档 README 内两条既有链接仍依赖后续改动。 |
| 完整性 | S | 十种完整翻译、相互跳转、英文首页及远端提交得到验证。 | 分享图已提供，GitHub 分享预览设置仍为默认。 |

## Result

- T1: 提交及 GitHub 页面均展示十份完整 README，英文为首页，简体中文独立可访问，章节和技术内容已对照。
- T2: 暂存树核对 90 条语言切换和 700 条相对路径或锚点，十页实际渲染的导航、图片、表格和代码块通过回查。
- T3: 远端 main 已指向 a3ac1a0de69c8b4d4f3b35d857f5cf236ff03408，该提交仅包含十份 README。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 范围限定为现有项目文档的完整本地化与快进交付
- Snapshot: a3ac1a0de69c8b4d4f3b35d857f5cf236ff03408
- Evidence: 任务执行日志 002、003 的暂存树、CLI 预览和 GitHub 页面观测。
- Result clarity: 十种明确语言共享相同内容及入口，默认英文已确认。
- Bounded impact: 仅变更根 README 和九份译文，引用已存在的文档和品牌素材。
- Low risk: 文档改动可逆，推送只包含一个范围固定的文档提交。
- Sufficient verification: 已核对公开提交、十篇渲染、相对链接和命令，未运行项目测试。
- Task fingerprint: 5e58c0ee9bfa8078f30da5f708fcae003b1cc0feee474858792716faa57dae24

## Verification

- Passed: 远端 main 回查与已验 GitHub 渲染和本地内容快照一致，PNG 已读取并核对尺寸及文件字节。
```

## 范围

```
主 README 和九个翻译页面。沿用现有 Logo 和分享封面，保持专题文档、运行时和远端设置不动。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "项目 README 提供十种完整且事实一致的语言版本，英文作为 GitHub 首页，现有简体中文版保留且可直接访问。"
  },
  {
    "id": "t2",
    "description": "所有版本的首屏均提供可相互跳转的语言导航，安装命令、图片、文档入口和已知限制保持一致。"
  },
  {
    "id": "t3",
    "description": "仅提交 README 本地化改动，推送并核验远端 origin/main。"
  }
]
```
