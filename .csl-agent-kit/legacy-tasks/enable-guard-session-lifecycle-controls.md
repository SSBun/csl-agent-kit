---
legacy: true
task_id: enable-guard-session-lifecycle-controls
reason: historical
source_sha256: 9a92ab4752592bc64bb81987395810cdb6d58493e23a7bade3140eb920d9832c
---

# 支持 Guard 会话内暂停停止和重启

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 20:52)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/enable-guard-session-lifecycle-controls/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/enable-guard-session-lifecycle-controls/original.md)

```
# 支持 Guard 会话内暂停停止和重启

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 20:52) |
| Artifacts | [Artifacts](../artifacts/enable-guard-session-lifecycle-controls/) |
| Kind | Task |

## Scope

补齐 Guard 查看窗口内的生命周期控制，支持直接输入明确的暂停／恢复／停止／重启请求及等价短命令。停止后保留控制入口；主会话仍拥有执行进程生命周期。包括已有主会话管理入口、必要说明与隔离验证，不操作用户现有 Guard 或业务任务，不运行单元／项目测试，不创建 worktree。

## Target
- [x] T1: 用户可在 Guard 查看会话内直接暂停、停止和重启同一个 Guard；停止后仍有可用的重启入口，无需返回主会话手动操作。
- [x] T2: 暂停、停止、恢复和重启有明确且可核验的效果，重启保留 Guard 身份、职责及会话，确认旧执行进程退出后才启动新执行者。
- [x] T3: 生命周期控制保留目标授权、用户中止和未知投递保护，只读或陈旧客户端不能控制其他实例；反馈、文档与现有管理入口保持一致。

## Plan

1. 追踪查看客户端、daemon 和主会话 bridge 的控制边界，保存当前行为基线。
2. 为查看窗口保留连接主会话 bridge 的受控管理通道，校验可写查看者身份；实现串行停止／恢复／重启和旧进程退出核验。
3. 查看端识别明确、完整的生命周期请求，停止后保留窗口控制，不把模型输出或普通业务消息当管理命令；同步主会话 restart 入口与说明。
4. 使用隔离存储、合成目标、本机确定性模型和真实进程／IPC／原生客户端验证；运行语法、必要类型与技能质量检查，完成 R2 独立只读审查和最终验证。

## Decisions

- 用户在上一步 Guard 会话内聊天的语境下提出暂停／停止／重启需求，本次以同一查看窗口的直接控制为入口。恢复复用已有语义，重启为停止旧执行者并恢复同一个 Guard，不创建替代 Guard。
- 生命周期操作不依赖模型判断或模型完成当前轮次，查看端只识别明确的整条请求；普通业务对话和模型输出不触发控制。
- 主会话 bridge 负责执行进程与未决账本，查看窗口只能控制已验证的自身 Guard。现有用户中止／等待用户和未知投递边界不能由查看端重启绕过。
- 验证仅用有界、可清理的隔离产品进程及本机确定性模型，不部署真实监督、不读取真实认证，不执行截图相关业务。

## Execution Log

### 001 — 当前控制路径确认

client 目前直接向 daemon 发送 pause/stop，显式拒绝 resume；断线后 writable 清零且 stopped 状态不再连接，因此同一窗口无法重启。bridge 已拥有 stop/resume，但无 restart 或查看控制通道；停止回执早于旧进程实际退出，不能直接串接两条命令假定重启完成。当前只读性由 daemon 的查看写入者控制，需要沿用这一身份边界而非让所有查看者获得管理权。

### 002 — 隔离验证超时与恢复

首轮及扩展生命周期观察通过；补充自定义计划保留检查时，完整运行超过工具 60 秒限时，没有返回完成结果。核对该隔离根后确认 runner 与 Guard 进程均已退出，保存 timeout-observation.json 后才清理遗留目录；没有用户实例参与。此轮不能作为最终验证证据。

已在验证脚本加入阶段轨迹，并修正第二只读查看者进入前的同步条件：必须等待重启发起窗口完成重新接管，而不只等待 Guard 状态变为 sleeping。先排除验证端抢占写入者的竞态，再定位剩余等待；尚不据此认定产品根因。

### 003 — 当前结果与完整验证

bridge 新增每 Guard 串行控制、旧进程退出核验和查看连接身份绑定；daemon 只向可写查看者提供控制凭据。查看客户端保留独立控制连接，识别完整控制请求；stop 后保留窗口，明确请求 restart 后接回同一 Guard 的新代次。主会话菜单、命令和 guard_manage schema 已增加 restart，文档与技能同步。

验证端增加重启后可写接管同步及阶段轨迹后，当前完整流程约8秒结束并清理全部隔离进程／目录。生命周期观察全部通过，包含修改后的600秒计划保留、模型未回复时暂停、初始化暂停保持、停止后重开、主会话重载、关闭查看端后已受理重启继续完成、只读／跨Guard／陈旧代次拒绝，以及中止／未结／unknown投递保护。中断轮单独保留，不作为成功证据。

职责更新的原有集成路径在本任务副本中回归通过，没有改写上一 Completed 任务的证据。真实 SDK 1.8.0 加载当前扩展并观察到 restart 工具 schema，无加载错误；JS语法、TS去类型语法及技能质量检查通过（0失败0警告）。当前说明及证据的11条本地链接和2个JSON示例有效。未运行单元／项目测试、真实业务模型或真实Rex窗口操作；未修改用户现有Guard。

## Task Summary

**Guard 控制与执行**：[Guard 组件](../../../bin/guards/)加入可写查看者证明、单 Guard 连接绑定、串行生命周期操作和确认退出后的重启；查看端保留停止后的控制入口，支持直接请求及安全重连，初始化暂停保持有效。

**Pi 管理入口**：[Pi 扩展](../../../pi/extensions/)在菜单、命令路由及工具 schema 中加入共用的 restart；[Pi 指南](../../../pi/)说明各操作效果、控制窗口和首次升级步骤。

**技能说明**：[agent-guard](../../../skills/meta/agent-guard/)同步 restart、查看控制与安全边界，并补充两个重启路由示例；保留现有英文规范与其他未提交工作。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 限制 |
| --- | --- | --- | --- |
| 简洁性（Simplicity） | A | 复用现有主会话bridge和stop/resume，集中增加restart、串行控制和查看者绑定；原生查看端保留独立控制连接，无新依赖、服务或持久schema。见Task Summary与T1/T2。 | 增加两条连接与临时权限状态，维护量高于单daemon查看；这是停止后仍可控制及只读隔离所需的边界。 |
| 稳定性（Stability） | A | 真实SDK/进程/IPC/client观察覆盖退出确认、代次及计划/历史保留、模型取消、初始化、断开/重载/退出，以及权限和投递拒绝；原职责流程回归及SDK扩展加载通过。见T1–T3与self-check。 | 曾一次验证中断，已保存并清理；强化验证同步后的当前完整运行通过。未穷举网络丢包时序、OS进程不可确认故障或真实Rex硬件交互，不能宣称全部环境通过。 |
| 完整性（Completeness） | A | 同窗口pause/stop/restart及恢复、停止后入口、主会话工具/菜单和必要说明均已交付，三项Target有当前证据；技能质量无失败或警告。 | 旧主会话扩展/Guard/查看进程仍需首次升级加载，本次未重启真实用户实例；未运行单元/项目测试、真实业务模型或独立TS语义类型检查。 |

## Result

- T1: 真实Guard进程、SDK1.8、Unix IPC及原生client中，完整控制请求实现暂停/恢复/停止/重启；模型请求未返回时可暂停。同窗口停止后可重启，重开已停止Guard不自动启动且可明确重启。基线及当前观察、完整阶段轨迹见本任务evidence；未操作用户实例或实际Rex窗口。
- T2: lifecycle-smoke-result.json观察pause/resume沿用PID、stop后旧PID身份确认退出、restart更换PID与generation而保留Guard ID/职责/SDK会话及修改后的600秒计划；覆盖活跃重启、初始化暂停保持和已受理操作不因查看端关闭而取消。新实例初始化仍如实显示starting。
- T3: 真实IPC拒绝只读、跨Guard绑定和陈旧代次；保留用户中止、未结投递、unknown保护，主会话重载可重新取得控制，退出后不可重启。职责回归通过，无业务提示投递；真实SDK扩展加载观察到restart schema。语法、技能质量0失败0警告、11本地链接和2JSON示例通过。曾一轮60秒中断已单独记录并核对清理，当前完整轨迹已通过；未运行单元/项目测试或独立TS语义类型检查。
- Review gate: Passed — round-01 为实际fresh只读独立审查，未确认finding或Target阻断缺口；负责人复核33文件快照及Git身份一致，精确身份风险已核验。保留真实Rex/硬件和全网络时序未验证的覆盖边界。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 新增查看窗口到主会话的生命周期控制通道，涉及可写权限/Guard及代次绑定、进程退出确认、并发重启和目标安全保持，需要独立审查。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/enable-guard-session-lifecycle-controls/evidence/b9df308063a2b3e5ed5ffc37c05a287b747738ded85b05178fa9be5293c132d4.json#b9df308063a2b3e5ed5ffc37c05a287b747738ded85b05178fa9be5293c132d4
- Evidence: .csl-agent-kit/tasks/artifacts/enable-guard-session-lifecycle-controls/evidence/self-check.md、当前Result及其机器观察
- Task fingerprint: b877026ba135fb288eaeb5f6f6c4df97fd818aee0d23471876fbb8bb7efc431c

## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/enable-guard-session-lifecycle-controls/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/enable-guard-session-lifecycle-controls/evidence/b9df308063a2b3e5ed5ffc37c05a287b747738ded85b05178fa9be5293c132d4.json#b9df308063a2b3e5ed5ffc37c05a287b747738ded85b05178fa9be5293c132d4 | no blocking findings | 7535301f3ddd8bdbcae673ea6cb963d89c14f642f96c5e126d7a51a65a309723 |

## Verification

- Passed: 独立报告已保存并核验，33文件字节和Git身份与审查快照一致，T1-T3及三维自评仍适用。当前完整生命周期轨迹及职责回归、真实SDK扩展schema、语法和技能质量证据有效；中断轮已单独记录并清理，不作为成功。未运行单元/项目测试或独立TS语义检查，未操作真实用户Guard或Rex窗口；旧实例仍需首次加载升级。
```

## 范围

```
补齐 Guard 查看窗口内的生命周期控制，支持直接输入明确的暂停／恢复／停止／重启请求及等价短命令。停止后保留控制入口；主会话仍拥有执行进程生命周期。包括已有主会话管理入口、必要说明与隔离验证，不操作用户现有 Guard 或业务任务，不运行单元／项目测试，不创建 worktree。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "用户可在 Guard 查看会话内直接暂停、停止和重启同一个 Guard；停止后仍有可用的重启入口，无需返回主会话手动操作。"
  },
  {
    "id": "t2",
    "description": "暂停、停止、恢复和重启有明确且可核验的效果，重启保留 Guard 身份、职责及会话，确认旧执行进程退出后才启动新执行者。"
  },
  {
    "id": "t3",
    "description": "生命周期控制保留目标授权、用户中止和未知投递保护，只读或陈旧客户端不能控制其他实例；反馈、文档与现有管理入口保持一致。"
  }
]
```
