---
legacy: true
task_id: pi-only-framework
proposal_id: subagent
reason: historical
source_sha256: 90627fc30cfe549a6c9d5c88df54157ec55626968cde340a5035a7f4310f2f9f
---

# 迁移到 Pi 专用框架并清理旧宿主集成

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-15 13:25)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/pi-only-framework/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/pi-only-framework/original.md)

```
# 迁移到 Pi 专用框架并清理旧宿主集成

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-15 13:25) |
| Artifacts | [Artifacts](../artifacts/pi-only-framework/) |
| Kind | Task |

## Target
- [x] T1: 安装、发布、运行时和当前文档只支持 Pi，清理弃用集成及专用代码，保留数据和模型兼容。

## Plan

以 Pi 包配置作为技能分发和预检的同一来源。CLI 只注册 Pi，Hook 只接受 Pi 运行事件。删除旧清单、适配器与已停用代码，保留历史记录、用户设置、模型接口及当前 Task 重构。用隔离安装预览、打包清单、SDK 发现和技能检查验证。

## Execution Log

### 001 — 移除旧宿主

已备份改动前的旧清单、技能、安装器与测试。包内技能分发和预检改用 `package.json` 的 `pi.skills`。移除三个宿主的安装、市场、Hook 入口与已停用代码。保留用户配置、模型扩展和历史记录。Subagent 规范已更新并采用。

### 002 — 隔离验证

[验证记录](../artifacts/pi-only-framework/evidence/verification.log) 包含安装预览、无效目标、模拟 Pi 命令的成功和失败、Hook 状态、技能质量、打包与 SDK 加载。第一次 SDK 发现混入用户技能，隔离 HOME 后 1.4.0、1.10.0 分别加载 13 个扩展和 16 个技能，无扩展错误。包内使用本地 YAML 依赖。未执行项目测试或真实安装。六个技能存在上下文预算警告，保留必要流程说明。

### 003 — 审查补证

第二轮已确认 TR-1 解决。补充[包内文件和摘要](../artifacts/pi-only-framework/evidence/distribution.log)、完整脚本、当前快照和上下文预算警告。对发布的 JS、TS、Python 和 Shell 扫描已移除的模块名，无静态引用。

第三轮已核实 TR-3，未发现产品缺陷。为彻底核对 TR-2 和 TR-4，向独立审查器提供只读全包检索和实时摘要校验。

### 004 — 清理失效测试读取

复核确认 TR-1 至 TR-4 已解决。TR-5 指出任务文件测试仍直接读取已删除内容，移除旧技能和已迁出的 brainstorming 断言，保留历史报告样本及其格式验证。语法检查和引用扫描复核。

### 005 — 干净检出目录

TR-5 已解决。移除旧元数据的空目录后核实 task-execute 只含 SKILL.md、evals、references，同步修订目录断言。

## Task Summary

Pi 为唯一宿主，旧目标拒绝，包仍支持由 Pi 提供的不同模型。删除项及二进制预览超出内置文本审查工具能力，使用独立 Pi SDK Agent 只读审查冻结资料。

## Self Assessment

| 维度 | 等级 | 依据与证据 | 局限 |
| --- | --- | --- | --- |
| 简洁性 | A | 单一路径与 Pi 注册 | 保留 CLI 参数别名 |
| 稳定性 | A | 两版 SDK 发现成功 | 未实装 |
| 完整性 | B | 打包、清理、文档和 Hook | 未执行项目测试 |

## Topic

- Schema: task-topic/v1
- Reference: self:subagent
- Repository: local
- Revision: 42d979c963d10f9f11598922d10a30eed1e4198167f61d53203ecddcb67ce9a1
- Applies: Pi 运行边界与路线图
- Mode: maintenance

## Topic Adoption

- Evidence: 取消跨宿主适配，沿用 Pi SDK 和现有授权边界。

## Result

- T1: Pi 包预检、旧目标拒绝、两版 SDK 与 Hook 状态见验证记录。
- Review gate: Passed — TR-1 至 TR-4 由独立读取、依赖扫描、脚本及摘要复核解决。TR-5 旧引用已清除，TR-6 空目录断言已更新，最终独立审查无阻断项。
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R2
- State: Current
- Reason: 宿主兼容与打包边界变更
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/6b0936172bc8161a3fd91599d74def1d1a32af436a236760d134399834ec8a2a.json#6b0936172bc8161a3fd91599d74def1d1a32af436a236760d134399834ec8a2a
- Evidence: T1
- Task fingerprint: a4686405ff7b976f11d92919bfb8019d4a938b15630ba3af84135f9d907bbcb7
## Review Reports

- Schema: task-review-reports/v1

| Round | Report | Snapshot | Outcome | SHA256 |
| --- | --- | --- | --- | --- |
| 01 | [Round 01](../artifacts/pi-only-framework/reviews/round-01.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/8d2157498138b7740e05a6449010c15e95726a0052e558c71d1e06c015ec753f.json#8d2157498138b7740e05a6449010c15e95726a0052e558c71d1e06c015ec753f | incomplete | 0e3933a7142e8508df38a40c50d16a765f96c6fac953c52ca7913fde2747837f |
| 02 | [Round 02](../artifacts/pi-only-framework/reviews/round-02.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/8d2157498138b7740e05a6449010c15e95726a0052e558c71d1e06c015ec753f.json#8d2157498138b7740e05a6449010c15e95726a0052e558c71d1e06c015ec753f | incomplete | 74ba9b6d56912f940b039890284eab06e96758974d8d0b79bb81d8d30bcf6e66 |
| 03 | [Round 03](../artifacts/pi-only-framework/reviews/round-03.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/cbef342b4f7c4701e524acf0731dbcf8f4b834b53a36bc28ab93330cdbc3171d.json#cbef342b4f7c4701e524acf0731dbcf8f4b834b53a36bc28ab93330cdbc3171d | no blocking findings | 49a9196945d99f51f8905bcda83ceaf527fda8c06d1f59f809577b6e70de3b7c |
| 04 | [Round 04](../artifacts/pi-only-framework/reviews/round-04.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/cbef342b4f7c4701e524acf0731dbcf8f4b834b53a36bc28ab93330cdbc3171d.json#cbef342b4f7c4701e524acf0731dbcf8f4b834b53a36bc28ab93330cdbc3171d | findings | 3164fbdf5c9818a38db0f8ded4e68bd9724f9186766bf15054d277cbc9bac2f6 |
| 05 | [Round 05](../artifacts/pi-only-framework/reviews/round-05.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/c70ba05d44751eebfae4bdef6c534af89ea65b6fe03c48f5bbef690b474cd156.json#c70ba05d44751eebfae4bdef6c534af89ea65b6fe03c48f5bbef690b474cd156 | findings | e3d3f37f5290bd8e29ea2a97839eee91fbd7d33f2732daccb46741fc65c00fe9 |
| 06 | [Round 06](../artifacts/pi-only-framework/reviews/round-06.md) | snapshot:.csl-agent-kit/tasks/artifacts/pi-only-framework/evidence/6b0936172bc8161a3fd91599d74def1d1a32af436a236760d134399834ec8a2a.json#6b0936172bc8161a3fd91599d74def1d1a32af436a236760d134399834ec8a2a | no blocking findings | 97b723d7609a004f6d811abc20ef6f0f48af2282c40ca29ccc0633f16f8fbf73 |

## Verification

- Passed: 最终复跑安装预览、拒绝旧宿主、模拟 Pi CLI、技能检查、本地 npm 打包和双版 SDK 发现，核对快照、主题与独立报告。未运行测试和真实安装。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "安装、发布、运行时和当前文档只支持 Pi，清理弃用集成及专用代码，保留数据和模型兼容。"
  }
]
```
