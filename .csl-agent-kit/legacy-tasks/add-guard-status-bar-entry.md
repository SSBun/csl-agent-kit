---
legacy: true
task_id: add-guard-status-bar-entry
reason: historical
source_sha256: baae742bdfb14eb3466526ffebc9fb6a4b0a47c7956be4b4e187c180e2ceee06
---

# 新增 Guard 状态栏入口与会话内部署

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-08 13:24)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/add-guard-status-bar-entry/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/add-guard-status-bar-entry/original.md)

```
# 新增 Guard 状态栏入口与会话内部署

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-08 13:24) |
| Artifacts | [Artifacts](../artifacts/add-guard-status-bar-entry/) |
| Kind | Task |

## Target
- [x] T1: 移除 Guard 快捷键，在截图所示 Pi 底部状态行提供 Guard 图标和状态；未创建时默认显示 idle，不自动部署或启动监督。
- [x] T2: 点击状态栏 Guard 图标可以进入 Guard 会话；未部署时可在该会话中配置职责并下达启动命令，显式启动后才开始监督。
- [x] T3: 已有 Guard 时可进入对应会话并显示其实际状态，避免重复创建；保留当前其他状态栏内容及 Guard 管理能力。
- [x] T4: 修复用户 fullscreen 会话中点击 Guard 无响应，使用真实宿主的加载、布局及鼠标入口复现并验证，保留既有状态与部署边界。

## Scope

将 Guard 入口移至截图红线标出的底部状态行。保留其他状态项、已有 Guard 配置与生命周期能力。不操作真实业务 Guard，不运行单元测试或项目测试，不提交或发布。

## Plan

1. 按用户当前 fullscreen 会话检查入口加载、控制桥接是否触达，以及真实宿主的布局/鼠标分发。
2. 先保存可复现的失败观察，再作最小修复，验证同一入口和相关生命周期。
3. 更新证据、自评与独立只读复审；保留前一轮结果作为历史观察，不再用其替代本轮验收。

## Execution Log

### 001 — 确认目标与平台预检

用户确认已展示的完整交互目标：默认 idle 且未创建，点击进入 Guard 会话，显式启动后才监督，已有实例复用并保留其他状态信息。已检查 Pi 1.8.0 的扩展类型、TUI 文档、内置 Footer 与本项目自定义 Footer：setStatus 仅接受字符串，常规模式不向组件路由鼠标；已有 Codex Fast 扩展可能替换 Footer，因此不能用 Guard Footer 覆盖其内容。正在核实终端是否另有可复用的动作链接入口；尚未修改产品源码。

### 002 — 核实当前终端限制

rex whoami 已确认本会话的终端，随后对该完整 block ID 调用 modes：screen 为 primary，鼠标上报 1000/1002/1003 与 SGR 1006 均关闭。Pi TuiMainScreen 继承通用输入处理；组件鼠标解析与坐标派发由 TuiAltScreen 的 handleViewportInput 提供。扩展 setStatus 类型仅有 key/text，内置 Footer 只渲染字符串，无点击回调。已读取 Rex 当前 CLI 指南并查询公开 hyperlink/URL scheme 文档，未发现可直接调用 Pi 扩展回调的已文档化动作链接。该搜索不证明所有终端方案均不存在。

当前无法同时通过既有公开接口保留 regular 模式与实现原定单击入口。待用户选择使用 fullscreen 原生鼠标，或扩大到 Pi 宿主的 regular 点击接口支持。尚未修改产品文件、实际 Guard、终端模式或鼠标设置，也未启动监督。

### 003 — fullscreen 解阻与实施边界

用户说明已经切换 fullscreen，并明确要求继续实施。重新查询同一完整 Rex block 的 modes，确认 screen=alternate，鼠标 1000/1002/1003 与 SGR 1006 已开启；原平台阻碍解除，目标沿用此前已确认的完整交互。状态栏接入保留现有 Footer 容器与渲染结果，兼容 Codex Fast 替换子组件；未部署窗口只保存配置并连接主会话控制器，不创建 Guard 或启动 SDK、自动监督计时器。显式启动复用已有 create、daemon 与 viewer 路径；重复启动、只读配置窗口、旧 owner、目标停止/等待及未知投递均须拒绝或复用可核实实例。验证使用临时根与合成目标，不操作真实工作 Guard；已具备真实 SDK、Rex 和新上下文只读审查工具，后续按 R2 完成审查。

### 004 — 接入实现待核验

已接入状态栏文本与 Footer 容器点击区域，移除快捷键；容器原渲染及其他鼠标处理保留，Footer 子组件替换不重建状态栏。新增主会话持有的部署草稿与独占写入连接，部署窗口提供逐项配置、状态查询及显式启动，随后在同一进程转入现有 Guard 客户端。创建入口新增仅供部署路径使用的目标 hold 与未决投递检查；普通主 Agent 创建契约保持原状。源码已写入，尚未通过隔离集成核验，不能据此宣称运行成功。

### 005 — 部署与状态栏隔离观察

真实 Pi 1.8.0 SDK、IPC、Guard 执行进程与原生部署/查看客户端的隔离核验通过：idle 与配置阶段均没有 Guard 或模型调用；无效计划保留草稿；第二连接和旧 owner 被拒绝；目标停止、等待与未知投递阻止启动；显式启动后同一窗口完成交接，重复启动仅一个实例，普通对话及原有生命周期控制可用，停止实例不会被重复请求自动恢复。合成模型调用两次，业务投递为零，临时资源已清理。

真实 TuiAltScreen、内置 Footer、SDK 扩展加载和 SGR 鼠标归一化核验通过，覆盖其他状态保留、Footer 子组件替换、18 列宽度和卸载恢复。核验中修复了 Guard 手势的 release 事件向其他 Footer 处理器透传的问题；脚本的主题初始化、有效键位参数、屏幕坐标及自定义 Footer 截断前提也已校正。导航调用在此脚本中被观察替身截获，尚不证明 Rex 实际开窗；硬件鼠标未验证。

### 006 — Rex 实际开窗及最终边界核验

Rex 隔离会话内的真实部署客户端已观察到 idle、/setup 和 /start；并发打开只创建一个窗口，连接后复用，关闭后重新打开。首次 capture 由于未指定临时会话失败，探针已清理；新增导航和探针显式指定所属会话后通过。最终 Rex 列表仅剩原用户会话。逐项向导、取消保留、idle reload 重连、主会话退出后拒绝重新打开及初始化/退出竞态也已通过；后两项促使 TargetBridge.start 增加关闭前后检查并清理竞态中的控制服务器和心跳。八文件静态检查和 Pi 1.8 类型下的严格检查通过。未运行测试套件，未接触真实业务 Guard。

### 007 — 点击失败后重开

用户反馈实际点击 Guard 没有响应。已重开原任务，沿用此前已接受的交互目标，不新增确认；前一轮审查与验证仅证明原脚本覆盖的范围，不能证明当前用户点击链已通过。只读捕获当前终端，确认 fullscreen 鼠标模式开启且底部已显示新 Guard idle 状态，因此并非仅凭猜测要求用户重复切模式。正在核查实际宿主与旧复现脚本的差异，尚未改动产品源码。

### 008 — 实际 GUI 复现定位到窗口呈现

真实 InteractiveMode 的初始加载、reload 和 regular/fullscreen 切换均能接收合成点击，原入口本身可达。使用 cua-driver 在当前 Rex 精确窗口中选择本任务页签，再对 idle 状态文字发送窗口坐标点击：真实 Guard idle 页签随后出现，但截图仍显示原工作页签，未进入部署窗口。只读 Rex 列表确认新 Guard 窗口和 block 已创建；来源 block 可关联到明确的 Rex app client。此前核验只证明后端开窗与组件点击，没有验证 app 正在显示哪个窗口。正在核实显式客户端选择能力；未启动 Guard、未下达配置或业务命令。

### 009 — 修正客户端呈现并验证 GUI 链路

Rex 的 session.select 客户端动作可按已核实的 session/window ID 显示窗口；显式调用后，真实截图显示 Guard idle 与 /setup、/start。仅修改导航与指南：通过来源 block 的 owner 选择对应 app client，在新建、复用和返回时显式选中目标页签；区分“窗口不存在”和“客户端选择失败”，后者直接报告并保留缓存，避免错误地再新建窗口。未修改鼠标绑定或监督逻辑。

新增独立 Rex 会话运行真实 InteractiveMode 与当前扩展，使用实际窗口坐标点击 Guard：Rex app 显示了该临时会话的 Guard idle 页签，截图含配置/启动命令，Guard 定义数和模型调用均为零。后续复用的 GUI 点击尝试中窗口被切到其他会话，该次不计通过且停止继续输入；后端复用另行核验。临时探针会话和目录已清理，cua-driver 仅结束本轮 session，未停共享服务。临时资源已清理，未启动监督。后续无 app owner 的独立 Rex 会话补验并发去重、连接窗口复用和关闭重开通过；该探针先拒绝任何已连接用户 app 的来源，没有干预共享 GUI。该结果仅证明后端复用，不能替代第二次被打断的 GUI 观察。语法、严格类型、Markdown 检查通过；六个未改产品文件逐一与前轮快照对比相同，指南基线重建后哈希与前轮一致。

## Task Summary

**Pi 界面与指南**（[pi/](../../../pi/)）：移除 Guard 快捷键，增加始终可见的 idle/实际状态与 fullscreen 点击区域，保留现有 Footer 输出、其他状态及鼠标处理；指南补充部署、启动、复用和 regular 命令入口。

**Guard 控制与客户端**（[bin/guards/](../../../bin/guards/)）：增加独占连接的部署草稿与配置客户端，显式启动后交接既有 viewer；复用已有创建和生命周期路径，并检查目标 hold、未决投递、只读及 owner 身份。补齐主会话关闭时的启动竞态清理；Rex 导航按来源 client 显式选择实际页签，呈现失败保留缓存并报告错误。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性 | S | 复用现有 Footer 容器、目标桥接、Guard create 与 viewer；部署前不另建 SDK 会话或监督进程，无新增依赖。 | Footer 点击适配依赖已核实的 Pi 1.8 挂载布局，未来宿主变化需重新核验。 |
| 稳定性 | A | 前轮 SDK/IPC、生命周期及状态保留路径的六个产品文件哈希未变；本轮真实 InteractiveMode/Rex GUI 点击显示 idle、后端复用/重开及严格检查通过，见 evidence/click-fix/self-check.md。 | 未使用物理鼠标；第二次 GUI 复用尝试被窗口切换打断，不计通过。客户端拒绝控制的分支仅静态追踪，未改用户权限制造失败。 |
| 完整性 | A | T1–T3 未改路径继承已绑定证据；T4 对照真实场景修正后端开窗与可见呈现的缺口，GUI 实际显示配置窗口且 Guard/模型调用均为零。 | 用户主会话需 /reload 加载导航，运行中的旧查看客户端不会自动换版。未运行单元/项目测试或真实业务模型。 |

## Result

- T1: 当前八文件版本：真实 Pi 1.8.0 SDK 加载无错误、快捷键零项，原生 Footer 与视口经 SGR 鼠标派发触发入口；idle 和配置阶段无 Guard 或模型调用。见 evidence/footer-smoke-result.json、entry-smoke-result.json；硬件鼠标未验证。
- T2: 真实 Rex 隔离窗口显示 idle 与 /setup、/start，连接窗口可复用、关闭后可重开；真实 SDK/IPC/部署客户端覆盖向导、取消、idle reload、显式启动与同进程 viewer 交接、只读/旧 owner/目标 hold/未知投递拒绝及关闭竞态。见 evidence/rex-entry-result.json、entry-smoke-result.json。
- T3: 原 Footer 输出和其他状态保留、替换 Footer 及其他点击处理通过；交接后原 pause/resume/stop/restart 可用，重复启动复用同一停止实例且不恢复。多实例选择和 summary 状态映射已静态追踪；未运行真实业务模型或单元/项目测试。详见 evidence/self-check.md、static-check.json。
- T4: 实际 Pi/Rex GUI 坐标点击已显示 idle 部署页，零 Guard/模型调用；后端并发去重、复用和重开通过。详见 evidence/click-fix/self-check.md 和结果文件；中断的第二次 GUI 复用观察不计通过，需主会话 reload，未跑单元或项目测试。
- Review gate: Passed — Fresh 独立只读复审 8cda57ed-6292-4f3d-9954-8d18342a6606 无确认缺陷或 Target 阻断证据缺口；round-02 原文逐字节保留且摘要核对一致，44 文件快照 check-evidence verified。未改受审内容，保留 GUI 复用中断等非阻断限制。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 原部署/权限/恢复协作仍属 R2；此次修复跨越真实鼠标、Rex 后端窗口与 app client 可见选择，保持既有 Required 审查义务。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/add-guard-status-bar-entry/evidence/e4ed60c177f07edfceb397b9dc5eeb1b61c4dbca52d2e7b98beb59469cbf3f77.json#e4ed60c177f07edfceb397b9dc5eeb1b61c4dbca52d2e7b98beb59469cbf3f77
- Evidence: 见 evidence/click-fix/self-check.md、scope-proof.json、GUI 和后端回归结果及严格静态检查。三个维度自评已记录；中断的 GUI 复用尝试未计通过。
- Task fingerprint: 491017dda461fd3012e524ce1dd9dbcdd075216ee99b283e83b29eb0341e3ece
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/add-guard-status-bar-entry/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/add-guard-status-bar-entry/evidence/f5ba7d4b72771cfe6282a1f70e66b4f649cdea016981576d6d0aa4d6f7c3d666.json#f5ba7d4b72771cfe6282a1f70e66b4f649cdea016981576d6d0aa4d6f7c3d666 | no blocking findings | 215743ba3f05b2d7719d9eb4f92d355656d5b2c1d2e6f4d049ff15d1b0898ec1 |
| 02 | [Round 02](../artifacts/add-guard-status-bar-entry/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/add-guard-status-bar-entry/evidence/e4ed60c177f07edfceb397b9dc5eeb1b61c4dbca52d2e7b98beb59469cbf3f77.json#e4ed60c177f07edfceb397b9dc5eeb1b61c4dbca52d2e7b98beb59469cbf3f77 | no blocking findings | e90ea771b503da1048d01e911df5f8966564afba4afecd74bf25c76074ff5541 |

## Verification

- Passed: 最终 check-evidence 核实 44 文件实际内容和 Git 身份、两份托管报告摘要；round-02 与实际返回原文一致，无审查后漂移。真实 Pi/Rex 首次 GUI 点击显示 idle，后端并发去重/复用/关闭重开、严格类型/语法/文档检查通过；重核三维自评仍适用。探针已清理，未跑单元/项目测试、物理鼠标或真实业务模型，未启动用户 Guard；主 Pi 需 reload。
```

## 范围

```
将 Guard 入口移至截图红线标出的底部状态行。保留其他状态项、已有 Guard 配置与生命周期能力。不操作真实业务 Guard，不运行单元测试或项目测试，不提交或发布。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "移除 Guard 快捷键，在截图所示 Pi 底部状态行提供 Guard 图标和状态；未创建时默认显示 idle，不自动部署或启动监督。"
  },
  {
    "id": "t2",
    "description": "点击状态栏 Guard 图标可以进入 Guard 会话；未部署时可在该会话中配置职责并下达启动命令，显式启动后才开始监督。"
  },
  {
    "id": "t3",
    "description": "已有 Guard 时可进入对应会话并显示其实际状态，避免重复创建；保留当前其他状态栏内容及 Guard 管理能力。"
  },
  {
    "id": "t4",
    "description": "修复用户 fullscreen 会话中点击 Guard 无响应，使用真实宿主的加载、布局及鼠标入口复现并验证，保留既有状态与部署边界。"
  }
]
```
