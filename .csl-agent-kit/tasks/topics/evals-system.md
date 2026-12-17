# Evals System：框架质量与效果评估

- Schema: topic/v1
- Id: evals-system
- State: Active
- Revision: 24e4ab08029aa51e9d4a71fbe98063cccc06963844a1a8723e7ac6d456680ec4

## Scope

CSL Agent Kit 内部 Evals System。维护 Skill、Rule、SOP、Hook、Contract、Prompt、Tool、Task、Subagent、Memory、Guard、Context 与整套框架的评估设计、数据和实验方法。仅限研发，不进入 Pi 发布包。

## Spec Context

### S1 目的与验收

兼顾质量保障和持续优化。最终标准是安全、授权和必要约束下用户目标是否达成。稳定约束用独立审定的契约表达，具体故障和探索性实验用案例表达。禁止根据被测实现自行推导金标准。安全违规单列，不能用成本或速度抵消。

### S2 层次与证据

L1 静态结构，L2 单元与集成，L3 协议约束，L4 模型决策与轨迹，L5 跨系统协作与恢复，L6 仅给业务目标的端到端交付。区分执行路径和最终状态。优先使用确定性、执行、状态和轨迹评分器，语义判断可用盲审模型和人工评分，需证据、分歧记录和人工校准。评分器本身也要验证。

### S3 数据与隔离

开发、回归、验证、留出、对抗和脱敏真实用例分别管理。真实故障最小化后配对正反案例。请求隐藏预期、评分细则和其他回答。被测环境隔离答案和历史结果。禁止保存私密推理、凭据及未脱敏会话。合成数据和实测数据分开，缺证据不能通过。

### S4 实验与指标

分别评价正确性（含虚假完成）、指令遵循与过度执行、决策、安全、效率、稳定性、自主性和用户体验。对比实验固定数据、评分器、环境、模型与重复次数，单独记录变化因素。记录工作区内容摘要、SDK、Provider、模型及思考配置、提示与数据版本、样本量、成本来源和统计不确定性。允许原生 Pi 基线和逐项关闭组件的消融实验。区分通过、失败、错误、超时、受阻、跳过、证据不足、无效，报告全部分母。

### S5 边界与架构

本地 Node 工具，默认离线，不依赖生产任务系统可用。逻辑职责包括注册、数据集、契约、隔离环境、执行、事件记录、评分、指标、实验、证据存储、报告和门禁。真实模型调用单独授权。复用已有技能与专项套件，避免强制迁移。

## Decisions

### 分期路线（设计方向，不代表已完成）

E1 统一跨模块离线案例、盲请求、轨迹与结果评分、配对对比。E2 连接现有 Skill、Task、Memory、Execution Evidence 数据和版本化契约。E3 管理分层单元与集成测试、故障注入。E4 使用 Pi SDK 隔离执行、记录和恢复，真实模型按需授权。E5 补齐八维指标、重复采样与成本归因。E6 基线、消融、回归与置信区间。E7 经校准后接入 CI 门禁，保留人工复核。E8 可读报告、趋势、失败归因和回归样本回流。每阶段独立验证。

## Dependencies



## Resources

| Resource | Kind | Purpose | SHA-256 |
| --- | --- | --- | --- |

## Tasks

| Task | Relation | Reference | Purpose | Repository |
| --- | --- | --- | --- | --- |
| [将技能质量检查重构为仓库内部 Evals 系统](<../tasks/internal-evals.md>) | history | self:internal-evals | 前置技能质量检查与评分工具 | local |
| [建立 Evals System 设计主题与离线对照评估](<../tasks/evals-foundation.md>) | member | self:evals-foundation | 跨模块评估基础 | local |
| [统一四类评估套件与版本化契约](<../tasks/evals-registry.md>) | member | self:evals-registry | 统一套件与契约 | local |
| [交付 E3–E8 评估系统](<../tasks/evals-delivery.md>) | member | self:evals-delivery | 统筹集成 | local |
| [实现统一评估流水线及六个阶段模块](<../tasks/evals-pipeline.md>) | member | self:evals-pipeline | 统一运行契约和 CLI | local |
| [首轮离线验证 Evals System](<../tasks/verify-evals-offline.md>) | member | self:verify-evals-offline | 离线验证 | local |
| [统一评估验收与违规回归判定](<../tasks/evals-verdict.md>) | member | self:evals-verdict | BUG-001 统一验收 | local |
| [验证 V1 回归和 V2 十例真实模型采集](<../tasks/evals-live-pilot.md>) | member | self:evals-live-pilot | V1 与 V2 验证 | local |
| [十例对比纯模型、原生 Pi 与 Pi 加载 CSL](<../tasks/evals-pi-comparison.md>) | member | self:evals-pi-comparison | 三组只读实测 | local |
| [CAB-001 退款系统多阶段 Luna 对照实验](<../tasks/cab-luna.md>) | member | self:cab-luna | Luna 多阶段工程对照 | local |
