---
legacy: true
task_id: explain-pi-subagents-html
reason: historical
source_sha256: b49a81500f0a2a54f85b3d033bcb40036e58f125a613f412ff6125b508c45820
---

# 制作 Pi 子 Agent 插件实现原理双栏 HTML 教程

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-12 22:24)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/explain-pi-subagents-html/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/explain-pi-subagents-html/original.md)

```
# 制作 Pi 子 Agent 插件实现原理双栏 HTML 教程

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-12 22:24) |
| Artifacts | [Artifacts](../artifacts/explain-pi-subagents-html/) |
| Kind | Task |

## Scope

基于本机 pi-subagents 0.89.1 的源码调研报告，交付单个离线中文 HTML。保留左正文、右术语的双栏结构；不修改 Pi 配置或插件，不启动子 Agent，不创建 worktree，不运行项目测试套件。

## Plan

1. 沿前台本地执行入口核查定义发现、参数归一化、能力计划、SDK 子会话、事件收敛与结果写入。
2. 对照后台 runner 和 workflow 脚本的代码，明确进程／会话／Worker 的区别及隔离限度。
3. 输出双栏教程：正文、代码片段、交互式生命周期与联动术语解释；附版本、源码路径与定位。
4. 检查 HTML、内联脚本、离线依赖和浏览器显示；按静态报告的实际改动完成自检。

## Decisions

报告聚焦本地 Pi 子会话主路径，不将远程放置和外部 CLI adapter 的行为套用到本地 SDK 路径。采用 StyleKit Linear 风格的深色、细边框和紧凑排版，不引入外部字体或页面运行依赖。交互只辅助阅读，不执行插件或工作流。

## Execution Log

### 001 — 源码核查

index.js 在加载时根据宿主模式选择扩展，并检查安装版本与已加载版本。前台实际调用 childSessionFactory 创建 SDK AgentSession；后台 spawn runner，runner 内也使用子会话。Node 下 workflow 脚本通过权限受限子进程与 Worker／VM 运行；不能将其与子 Agent 执行进程混为一谈。已核对 tools 完整白名单、能力上限取交集，以及 permissions 不管理 bash 的明确边界。

### 002 — 教程交付与浏览器检查

已生成 69,574 字节的单文件 HTML：12 个章节、25 项术语、17 组正文源码定位，源码身份清单记录了 26 个本机文件。正文区分了前台同进程子会话、后台 runner 和工作流脚本环境；示例明确区分公开请求、源码节选与教学伪代码。

HTML 结构检查无不匹配标签、重复 ID 或外部资源；内联脚本语法通过。ego-browser 实际打开本地文件，桌面正文／术语栏宽度为 864px／320px，390px 窄屏无横向溢出。已观察章节联动、RPC 搜索、术语聚焦、全部25项切换和生命周期按钮。修复窄屏跳转词典时的定位标签后再次验证通过。截图、浏览器检查 JSON 和源码摘要位于 evidence。未运行项目测试套件或启动插件执行任务。

## Task Summary

**离线教程**：[deliverables](../artifacts/explain-pi-subagents-html/deliverables/) 新增独立 HTML，面向开发者解释子 Agent 插件的入口、定义解析、启动计划、SDK 会话、事件、后台运行、工作流与结果管理，采用左正文／右术语布局。

**证据与预览**：[evidence](../artifacts/explain-pi-subagents-html/evidence/) 保存版本与26文件摘要、HTML身份、浏览器观测，以及桌面和窄屏截图。没有修改插件源码、宿主配置或其他任务的实现文件。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| Simplicity | S | 一个HTML内嵌CSS与原生JS，无页面外部资源、框架、构建器或服务端；交互只辅助阅读。 | 源码核查阶段读取了本机包，文档阅读不依赖该包继续存在。 |
| Stability | A | 标签、ID、锚点和脚本检查通过；真实浏览器验证桌面与390px窄屏及主要交互，见browser-checks.json。 | 未覆盖所有浏览器或屏幕尺寸；源码机制为0.89.1静态追踪，未用真实模型验证运行行为。 |
| Completeness | S | 12章节、25术语、源码索引与单文件离线交付覆盖用户要求；正文左侧、术语右侧，联动与搜索实测可用。 | 未声称完整审计远程runner或外部CLI分支；该范围已在文档明确。 |

## Target
- [x] T1: 交付单文件离线中文HTML，左侧面向软件开发者详细解释本机pi-subagents实现，右侧解释对应术语与技术，内容简洁专业并附可核对的版本和源码依据。

## Result

- T1: 已交付69,574字节单文件中文HTML；左侧12章节解释本机pi-subagents 0.89.1实现，右侧25术语随章节联动并支持搜索与点击定位。正文17组源码定位对应26文件摘要。真实浏览器验证桌面双栏、390px窄屏、目录和术语交互；零外部页面资源，标签/锚点/脚本检查通过。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 可逆的离线源码调研报告，只增加文档和证据，不修改插件、宿主配置或业务执行。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/explain-pi-subagents-html/evidence/990f735e72902bdde85a010d308bc28d0f5a188bd62e4673ad6366d21cfdaf19.json#990f735e72902bdde85a010d308bc28d0f5a188bd62e4673ad6366d21cfdaf19
- Evidence: Execution Log 001/002、Self Assessment、evidence/source-index.json与browser-checks.json，以及桌面/窄屏截图。
- Result clarity: 交付物为单个中文HTML，正文与右栏用途明确，基于指定本机版本并标记源码节选与教学归纳。
- Bounded impact: 仅涉及本任务交付物和证据，网页不调用模型、后端、插件或外部页面资源。
- Low risk: 静态报告和本地阅读交互可直接替换，既有源码和配置未改，无外部副作用。
- Sufficient verification: 已核对源码入口至本地子会话调用，检查HTML结构/锚点/脚本，实际浏览器验证双栏、390px布局和主要交互。
- Task fingerprint: 04e8873c157d0a01ae21698a91da34e3ee9cedeb3636a83d43d3255e52fac5c5

## Verification

- Passed: 最终HTML与来源/浏览器证据已固定为5文件快照；页面无外部依赖，桌面和390px均无横向溢出；未运行项目测试套件或插件执行。
```

## 范围

```
基于本机 pi-subagents 0.89.1 的源码调研报告，交付单个离线中文 HTML。保留左正文、右术语的双栏结构；不修改 Pi 配置或插件，不启动子 Agent，不创建 worktree，不运行项目测试套件。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "交付单文件离线中文HTML，左侧面向软件开发者详细解释本机pi-subagents实现，右侧解释对应术语与技术，内容简洁专业并附可核对的版本和源码依据。"
  }
]
```
