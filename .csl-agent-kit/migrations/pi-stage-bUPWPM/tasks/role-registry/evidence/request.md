# 用户需求原文

> here is a question, in your design, placing the parsing role logic in the subagent_spawn method, but the spawn method shoul be general core dispatch method. if we add more built-in roles, must we change the subagent dispatch method? I think we should built a objec type to represent the agent role. so we can just create multiple buil-tin agent role presets, and every built-in agent can read their own configration if needed.

> implement this new subagent extension system and implement the first multi-modes reviewer, then optimize it to do e2e test to check if a reviewer can break the low power model's capability

本轮验收覆盖使用现有能力的可信内置角色注册、配置解析、通用派发、兼容旧入口、候选与正式任务双模式审查及独立性、真实 Luna 对照实验和成本与误报分析。未要求发布、更新用户设置或修改正在重构的任务系统。无后续需求修订。
