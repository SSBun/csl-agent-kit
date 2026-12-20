import { panelLanguage } from "./csl-settings.ts";

// Only look up UI strings. Keep command IDs, submitted choices and record contents intact.
const chinese: Record<string, string> = {
	slow: "较慢", stalled: "疑似停滞",
	Preview: "预览", turns: "轮", days: "天", s: "秒", "Project ID": "项目 ID", "An idle worker starts when needed.": "后台进程按需启动。",
	"Check interval or cron with IANA zone. Scheduled also uses it between batches.": "设置检查间隔或带 IANA 时区的 cron 表达式。定时模式也使用此设置安排批次。",
	"1–36500 days. Changes cleanup previews only. No automatic deletion.": "1–36500 天。仅影响清理预览，不会自动删除。", "Enter opens Review settings.": "按 Enter 打开审查设置。", "Follows the parent at launch.": "启动时继承父代理。", "Checked at turn boundaries. R removes the budget.": "每轮结束时检查。按 R 取消预算。", "Permissions are granted per request.": "按请求单独授权。", "1–30 turns": "1–30 轮", "1–300 turns": "1–300 轮", "1–600 seconds": "1–600 秒",
	"Applies to all projects. R removes the override and uses the saved Pi default.": "适用于所有项目。按 R 恢复 Pi 保存的默认设置。", "Uses the saved Pi default unless overridden. Session model changes do not apply.": "未指定时使用 Pi 保存的默认模型。会话模型更改不影响此项。", "Hybrid search needs a model and an index. Keyword search remains available without embeddings.": "混合检索需要模型和索引。没有向量嵌入时仍可使用关键词搜索。", "Read project and service status without starting inference or indexing.": "读取项目和服务状态，不启动推理或索引。",
	"Session Task:": "会话任务：", Subagents: "子代理", Next: "下一步", "in progress": "进行中", "in review": "审查中", running: "运行中", completed: "已完成", pending: "待处理", paused: "已暂停", blocked: "已阻塞", failed: "失败", cancelled: "已取消", draft: "草稿", accepted: "已采纳", implemented: "已实现", deferred: "已推迟", dropped: "已放弃",
	Run: "运行", Turns: "轮数", Usage: "用量", Elapsed: "耗时", Result: "结果", "Result (partial)": "结果（部分）", Unlinked: "未关联", "Needs reply": "等待回复",
	GOAL: "目标", NOW: "当前", NEXT: "下一步", CHECKS: "检查", BATCH: "批次", Pause: "暂停", Resume: "继续", Stop: "停止", Restart: "重启", "Check now": "立即检查", "Guard · Enlarge terminal · Esc closes": "监督 · 请放大终端 · Esc 关闭",
	"←→ Proposal   ": "←→ 提案   ", "A Retry save": "A 重试保存", "A Approve   R Reject": "A 批准   R 拒绝",
	Sections: "分区", Back: "返回", Close: "关闭", Scroll: "滚动", Move: "移动", Views: "切换", Select: "选择", Toggle: "切换", Header: "标题", Focus: "聚焦", Copy: "复制", Clear: "清空", Line: "行", Open: "打开", Checkpoints: "检查点", Files: "文件", Collapse: "折叠", Page: "页", Newer: "较新", Older: "较早", Original: "原文", Outcomes: "成果", Verification: "验证",
	"CSL Agent Kit Settings": "CSL Agent Kit 设置", General: "通用", Panels: "面板", Language: "语言", Task: "任务", Guard: "监督", Subagent: "子代理", Review: "审查", Memory: "记忆",
	"Sets the interface language for all projects. Reopen other panels to apply.": "适用于所有项目。其他面板重新打开后生效。",
	"Applies immediately": "立即生效", "Next turn": "下一轮生效", "New Guards": "新建监督时生效", "New runs · local storage": "新运行 · 本地存储", "New reviewers": "新审查时生效", "Memory settings": "记忆设置",
	"Ctrl+U clear · Enter confirm · Esc cancel": "Ctrl+U 清空 · Enter 确认 · Esc 取消", "Tab views · Enter edit · Esc back": "Tab 切换 · Enter 编辑 · Esc 返回", "↑↓ Move   Enter Edit   Tab Views   R Reset   Esc Back": "↑↓ 移动   Enter 编辑   Tab 切换   R 重置   Esc 返回",
	Filter: "筛选", Value: "值", "No matches": "无匹配项", User: "用户", Default: "默认", Inherited: "继承", Effective: "当前生效", Checked: "已检查", Error: "错误", Invalid: "无效", Unavailable: "不可用", Enabled: "已启用", Disabled: "已停用", On: "开", Off: "关",
	Confirmation: "确认", "Effective mode": "当前模式", session: "会话", project: "项目", global: "全局", default: "默认", inherit: "继承", confirm: "确认", solo: "自主", "session mode": "会话模式", "project mode": "项目模式", "global mode": "全局模式", "Session panel": "会话面板", "Show status text": "显示状态文字",
	"Session overrides project, then global. Changes apply on the next turn.": "优先级从高到低为会话、项目、全局。下一轮生效。",
	"Solo skips framework confirmations. Host approvals and quality gates remain.": "自主模式跳过框架确认，保留宿主审批和质量检查。",
	"Enter or Space toggles labels for tasks, proposals and subagents immediately. Icons stay visible.": "按 Enter 或空格切换任务、提案和子代理的状态文字。图标始终显示。",
	Model: "模型", Thinking: "思考", "Thinking level": "思考强度", "Default model": "默认模型", "Guard model": "监督模型", "Guard thinking level": "监督思考强度", "Loading Guard models…": "正在加载监督模型…", Supervision: "监督", "Goal mode": "目标模式", single: "单次", scheduled: "定时", Single: "单次", Schedule: "调度", "Schedule type": "调度类型", Interval: "间隔", "Event-driven": "事件驱动", Dispatch: "派发", "Dispatch policy": "派发策略", "System default": "系统默认", Custom: "自定义", "Observe only": "仅观察", "Target settled": "目标已结束", "Target error": "目标出错", Timer: "计时器", "Allowed dispatch events": "允许派发的事件",
	"New Guards only. Model and thinking save together. R resets both.": "仅用于新建监督。模型与思考强度一起保存，按 R 同时重置。",
	"Single stops on completion. Scheduled repeats after verification.": "单次模式完成后停止。定时模式在验证后重复执行。",
	"Choose Scheduled to edit the interval or cron expression.": "选择定时模式可编辑间隔或 cron 表达式。",
	"Observe only disables automatic instructions. Explicit creation options take precedence.": "仅观察模式关闭自动指令。创建时指定的选项优先。",
	"Space toggles this event for new Guards. An empty set means observe only.": "空格切换新监督的事件。全部关闭时仅观察。",
	"Agent profiles": "代理配置", analysis: "分析", explorer: "探索", reviewer: "审查", Profile: "配置", Storage: "存储", Retention: "保留期限", "Retention days": "保留天数", Local: "本地", "Automatic cleanup": "自动清理", Fixed: "固定", Execution: "执行", "Concurrent runs": "并发运行数", "Run records": "运行记录", "System limit": "系统限制", "Execution limits": "执行限制", "Max turns": "最大轮数", "Timeout (seconds)": "超时（秒）", "Token budget": "Token 预算", Unlimited: "无限制", Access: "访问权限", Workspace: "工作区", "No tools": "无工具", "Read-only · explicit grants": "只读 · 需明确授权",
	"Edit new runs only. Resumed agents keep their original limits.": "仅影响新运行。恢复的代理保留原有限制。", "Cleanup requires a separate preview and confirmation.": "清理需要单独预览和确认。", "Additional runs wait for admission.": "超出上限的运行将排队等待。", "Collect outstanding results to free capacity.": "领取待取结果可释放容量。",
	Reviewer: "审查代理", "Review model": "审查模型", "Inherit from parent": "继承父代理", "Effective configuration": "生效配置", "Resolved model": "实际模型", "Resolved thinking": "实际思考强度", Compatibility: "兼容性", "Available · supported": "可用 · 支持",
	"Used for new reviewers. Reset either override independently.": "用于新审查代理。两项设置可分别重置。", "The parent supplies any unset fields.": "未设置的字段继承父代理。", "The selected model must support this level.": "所选模型需支持此思考强度。", "The launch resolver checks again at dispatch.": "派发时将再次检查。",
	"Automatic learning": "自动学习", "Memory Agent": "记忆代理", Project: "项目", Worker: "后台进程", Formation: "记忆生成", "Memory model": "记忆模型", "Use saved Pi default": "使用 Pi 默认设置", Retrieval: "检索", Embedding: "向量嵌入", "Refresh status": "刷新状态", Live: "实时", "Not initialized": "未初始化", "Not configured": "未配置", "Checking…": "检查中…", Environment: "环境", Service: "服务",
	"Send future exchanges to the Memory model?": "将未来的对话发送给记忆模型？", "Automatic memory · this project": "自动记忆 · 当前项目", "Memory model · all projects": "记忆模型 · 所有项目",
	"Run /reload after enabling. Disabling stops capture and keeps saved memories.": "启用后运行 /reload。停用将停止采集并保留已存记忆。", "Enabling sends future visible exchanges to the Memory model. Run /reload after enabling.": "启用后会将未来的可见对话发送给记忆模型。启用后运行 /reload。",
	"Run csl-agent-kit memory init in this project, then refresh.": "在当前项目运行 csl-agent-kit memory init，然后刷新。",
	Overview: "概览", Proposals: "提案", Tasks: "任务", Work: "工作区", Props: "提案", History: "历史", Plan: "计划", Results: "结果", Workflow: "工作流", Resources: "资源", Summary: "摘要", Details: "详情", Reviewers: "审查代理", Evidence: "依据", Reason: "原因", "Project Proposals": "项目提案",
	Chat: "对话", Progress: "进度", Activity: "动态", Settings: "设置", "[− Hide details]": "[− 隐藏详情]", "[+ Show details]": "[+ 显示详情]", "Tab views · PgUp/Dn · Esc": "Tab 切换 · PgUp/Dn · Esc", "Enter send · Tab views · PgUp/PgDn scroll · Esc close": "Enter 发送 · Tab 切换 · PgUp/PgDn 滚动 · Esc 关闭",
	"CSL Agent Kit Memory": "CSL Agent Kit 记忆", "On · Silent": "开 · 静默", JOBS: "作业", Active: "进行中", Completed: "已完成", Failed: "失败", Paused: "已暂停", "Worker error": "后台进程错误", "UNRESOLVED JOBS": "待处理作业", "No pending proposals.": "没有待处理的提案。", "Proposed memory": "拟保存的记忆", "Applies when": "适用条件", Before: "原文", "Exact proposal": "完整提案", "Proposal ID": "提案 ID", "↑↓ Scroll   Tab Views   Esc Close": "↑↓ 滚动   Tab 切换   Esc 关闭",
	"Run unavailable · Esc Close": "运行不可用 · Esc 关闭", "Esc Close · ↑↓ / Ctrl+P/N Scroll": "Esc 关闭 · ↑↓ / Ctrl+P/N 滚动",
};

export function panelText() {
	const localized = panelLanguage() === "zh-CN";
	return (text: string) => localized && Object.hasOwn(chinese, text) ? chinese[text] : text;
}
