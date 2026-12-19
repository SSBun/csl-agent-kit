import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT, type PanelContent } from "../lib/panel.ts";
import { TASK_FOCUS_ENTRY_TYPE, restoreFocusedTask } from "../lib/task-focus.ts";
import { browseTasks } from "../lib/task-browser.ts";
import { clean, list, load, pages, status, summary, type Item } from "../lib/current-plan.ts";
import type { TaskRegion } from "../lib/agent-activity.ts";

import { AGENT_PANEL_EVENT, type AgentPanel } from "../lib/workspace-preview.ts";
const header = "Session Task:";
const active = (row: Item) => ["in_progress", "in_review"].includes(row.status);
const glyph: Record<string, string> = { historical: "◷", completed: "✅", pending: "⏳", in_progress: "▶", in_review: "🔍", blocked: "!", paused: "Ⅱ", cancelled: "×" };
function projectProposals(cwd: string) {
	const rows: (Item & { createdAt?: string })[] = list(cwd, "proposal");
	// Number by creation, independently of activity, filtering and recent views.
	const ordered = [...rows].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "") || a.id.localeCompare(b.id));
	const labels = new Map(ordered.map((row, i) => [row.id, `P${i + 1}`]));
	return rows.map(row => ({ ...row, label: labels.get(row.id)! }));
}
function grouped(rows: Item[]) {
	const groups = new Map<string, string[]>();
	for (const row of rows.slice(0, 20)) {
		const key = status(row);
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key)!.push(`${glyph[row.status]} ${clean(row.title)}`);
	}
	return [...groups].flatMap(([key, names]) => [`── ${key} ──`, ...names]);
}

export default function cslTaskOverlay(pi: ExtensionAPI) {
	let session: ExtensionContext | undefined;
	let focus: string | undefined;
	const numbers = new Map<string, number>();
	function numberFor(id: string) {
		if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
		return numbers.get(id)!;
	}
	function resolveNumber(ctx: ExtensionContext, number: number) {
		const id = [...numbers].find(([, n]) => n === number)?.[0];
		if (!id) return undefined;
		return list(ctx.cwd, "task").find(row => row.id === id);
	}
	let recent: string[] = [];
	let viewed: string[] = [];
	let timer: ReturnType<typeof setInterval> | undefined;
	let browsing = false;
	let activity: Pick<AgentPanel, "session" | "agents"> | undefined;
	const unsubscribeActivity = pi.events.on(AGENT_PANEL_EVENT, data => {
		const panel = data as AgentPanel;
		if (panel && Array.isArray(panel.agents)) activity = { session: panel.session, agents: panel.agents };
	});
	const publish = (content: PanelContent) => pi.events.emit(PANEL_SECTION_EVENT, { id: "tasks", content });
	async function show(ctx: ExtensionContext, proposals = false, key?: string, tags?: string, destination?: Parameters<NonNullable<TaskRegion["openTask"]>>[1]) {
		if (browsing) return;
		browsing = true;
		try {
			const data = pages(ctx.cwd, tags, () => activity && activity.session === ctx.sessionManager.getSessionId() ? activity.agents : []);
			for (const row of data[0]) {
				const number = numbers.get(row.key);
				if (number) row.title = `T${number} ${row.title}`;
			}
			const labels = new Map(projectProposals(ctx.cwd).map(p => [p.id, p.label]));
			for (const row of data[1]) {
				const label = labels.get(row.key);
				if (label) row.title = `${label} ${row.title}`;
			}
			const tab = proposals ? 1 : 0;
			if (key && !data[tab].some(row => row.key === key)) return ctx.ui.notify("Record unavailable", "warning");
			const branch = session;
			await browseTasks(ctx, data, tab, key, undefined, id => {
				if (!branch || branch !== session || id.startsWith("legacy:") || viewed[0] === id) return;
				viewed = [id, ...viewed.filter(key => key !== id)].slice(0, 3);
				refresh();
			}, destination);
		} catch (error) { ctx.ui.notify(clean(String(error)), "warning"); }
		finally { browsing = false; }
	}
	function refresh() {
		const ctx = session;
		if (!ctx?.hasUI) return;
		try {
			const tasks = list(ctx.cwd, "task");
			if (ctx.mode !== "tui") return publish(tasks.length ? grouped(tasks) : undefined);
			const index = new Map(tasks.map(t => [t.id, t]));
			const current = focus && index.get(focus);
			const task = current && active(current) ? load(ctx.cwd, current.id) : undefined;
			const related = recent.flatMap(id => {
				const row = index.get(id);
				return row ? [row.proposalId, ...row.proposalIds ?? []] : [];
			});
			const keys = new Set([task?.proposalId, ...viewed, ...related].filter((id): id is string => !!id));
			const records = new Map(projectProposals(ctx.cwd).map(p => [p.id, { ...p, title: `${p.label} ${p.title}` }]));
			for (const id of records.keys()) keys.add(id);
			const proposals = [...keys].flatMap(id => records.get(id) ?? []);
			const owner = task?.proposalId ? records.get(task.proposalId) : undefined;
			const topic = owner ? { ...owner, title: `Proposal · ${owner.title}` } : undefined;
			const rows = recent.flatMap(id => index.get(id) ?? []).filter(t => t.status !== "historical").slice(0, 3);
			if (!task && !rows.length && !proposals.length) return publish(undefined);
			publish((_tui, theme) => {
				let widths: number[] = [];
				const region = {
					proposals,
					summary: task ? { ...summary(task, topic), title: `T${numbers.get(task.id)} ${clean(task.title)}` } : undefined,
					invalidate() { widths = []; },
					openTask(id, destination) { if (ctx === session) void show(ctx, false, id === header ? undefined : id, undefined, destination); },
					openTopic(id) { if (ctx === session) void show(ctx, true, id || undefined); },
					taskAt(x, y) { if (x >= 0 && x < widths[y]) return y === 0 ? header : rows[y - 1]?.id; },
					render(width, showStatusText = true, t = text => text) {
						if (!rows.length) return [];
						const lines = [truncateToWidth(theme.bold(theme.fg("accent", t(header))), width)];
						rows.forEach((row, i) => {
							const tail = showStatusText ? theme.fg("muted", `  ${t(status(row))}`) : "";
							const label = truncateToWidth(`${glyph[row.status]} T${numbers.get(row.id)} ${clean(row.title)}`, Math.max(1, width - visibleWidth(tail)));
							lines.push(truncateToWidth((i ? label : theme.bold(label)) + tail, width));
						});
						widths = lines.map(line => visibleWidth(line));
						return lines;
					},
				} satisfies TaskRegion & { invalidate(): void };
				return region;
			});
		} catch (error) {
			if (!String(error).includes("busy")) publish([`⚠ ${clean(String(error)).slice(0, 160)}`]);
		}
	}
	function restore(ctx: ExtensionContext) {
		viewed = [];
		session = ctx;
		const entries = ctx.sessionManager.getBranch();
		focus = restoreFocusedTask(entries);
		// First focus assigns the number. Recency only controls display order.
		numbers.clear();
		for (const entry of entries) {
			const id = restoreFocusedTask([entry]);
			if (id) numberFor(id);
		}
		const ids = new Set<string>();
		for (let i = entries.length - 1; i >= 0; i--) {
			const id = restoreFocusedTask([entries[i]]);
			if (id) ids.add(id);
		}
		recent = [...ids];
		refresh();
	}
	function setFocus(ctx: ExtensionContext, id?: string) {
		if (id && !list(ctx.cwd, "task").some(t => t.id === id)) throw new Error(`Unknown task: ${id}`);
		pi.appendEntry(TASK_FOCUS_ENTRY_TYPE, { taskId: id ?? null });
		focus = id;
		if (id) {
			numberFor(id);
			recent = [id, ...recent.filter(key => key !== id)];
		}
		refresh();
	}
	pi.events.on(PANEL_READY_EVENT, refresh);
	pi.on("session_start", async (_event, ctx) => {
		clearInterval(timer);
		restore(ctx);
		if (ctx.hasUI) { timer = setInterval(refresh, 5000); timer.unref?.(); }
	});
	pi.on("session_tree", async (_event, ctx) => restore(ctx));
	pi.on("session_shutdown", () => { clearInterval(timer); unsubscribeActivity?.(); activity = undefined; session = undefined; focus = undefined; recent = []; publish(undefined); });
	pi.on("before_agent_start", (event, ctx) => {
		if (event.messageType !== "user") return;
		const match = /(?:\btasks?\b\s*(?:number\s*|no\.\s*)?|任务\s*(?:编号\s*)?|继续\s*(?=#)|\bcontinue\s+(?=#))#?([1-9]\d*)(?![\w-]|\.\d)/i.exec(event.prompt);
		const refs = new Set<string>();
		for (const hit of event.prompt.matchAll(/(?<![a-z0-9_-])([TP][1-9]\d*)(?![a-z0-9_-]|\.\d)/gi)) refs.add(hit[1].toUpperCase());
		if (match) refs.add(`T${match[1]}`);
		if (!refs.size) return;
		const resolved = new Map<string, string>();
		try {
			if ([...refs].some(key => key.startsWith("P"))) {
				for (const row of projectProposals(ctx.cwd)) resolved.set(row.label, `proposal ${row.id} (${row.status})`);
			}
			if ([...refs].some(key => key.startsWith("T"))) {
				for (const row of list(ctx.cwd, "task")) {
					const n = numbers.get(row.id);
					if (n) resolved.set(`T${n}`, `task ${row.id} (${row.status})`);
				}
			}
		} catch { /* Leave unavailable references unresolved. */ }
		const content = ["For session task or project proposal references only, use these IDs. Check current context before acting. Do not guess unresolved IDs or infer authorization.",
			...[...refs].map(key => `${key}: ${resolved.get(key) ?? "unresolved"}`)].join("\n");
		return { message: { customType: "csl-task-number", content, display: false } };
	});
	pi.registerTool({
		name: "task_focus", label: "Task Focus", description: "Focus by canonical taskId, look up a session taskNumber without changing focus, or read current focus.",
		promptGuidelines: ["Call task_focus after creating, starting, reopening or resuming a task.", "For session task references such as T2 or task #2, resolve taskNumber first and use its canonical ID. Never infer the ID from list order or another branch."],
		parameters: { type: "object", properties: { taskNumber: { type: "integer", minimum: 1 }, taskId: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" } } },
		async execute(_id, params, _signal, _update, ctx) {
			if (typeof params.taskNumber === "number") {
				if (params.taskId !== undefined) throw new Error("Use either taskNumber or taskId.");
				const row = resolveNumber(ctx, params.taskNumber);
				if (!row) throw new Error(`Unknown session task T${params.taskNumber}. Check the session branch or ask for the task ID.`);
				return { content: [{ type: "text", text: `Session task T${params.taskNumber}: ${row.id} · ${clean(row.title)} · ${row.status}` }],
					details: { taskId: row.id, taskNumber: params.taskNumber, storageSchema: "task-storage/v2" } };
			}
			if (typeof params.taskId === "string") setFocus(ctx, params.taskId);
			const taskId = focus && list(ctx.cwd, "task").some(t => t.id === focus) ? focus : null;
			return { content: [{ type: "text", text: taskId ? `Focused task: ${taskId}` : "No focused task in this session." }],
				details: { taskId, storageSchema: "task-storage/v2" } };
		},
	});
	pi.registerCommand("task-focus", {
		description: "Focus a task by ID, show focus or clear focus",
		getArgumentCompletions: prefix => ["clear", ...list(session?.cwd ?? process.cwd(), "task").map(t => t.id)]
			.filter(id => id.startsWith(prefix)).map(value => ({ value, label: value })),
		async handler(args, ctx) {
			try {
				if (args.trim()) setFocus(ctx, args.trim() === "clear" ? undefined : args.trim());
				ctx.ui.notify(focus && list(ctx.cwd, "task").some(t => t.id === focus) ? `Focused task: ${focus}` : "No focused task", "info");
			} catch (error) { ctx.ui.notify(clean(String(error)), "warning"); }
		},
	});
	pi.registerCommand("proposals", {
		description: "Browse proposals or filter by tags, e.g. /proposals memory,pi",
		async handler(args, ctx) {
			const tags = args.trim() || undefined;
			if (ctx.mode === "tui") return show(ctx, true, undefined, tags);
			const rows = list(ctx.cwd, "proposal", tags);
			ctx.ui.notify(rows.map(row => `${clean(row.title)} · ${status(row)}`).join("\n") || "No proposals", "info");
		},
	});
	pi.registerCommand("tasks", {
		description: "Browse tasks or use /tasks proposals [tag,tag] to find proposals",
		async handler(args, ctx) {
			const [view, tags] = args.trim().split(/\s+/);
			const proposals = view === "proposals" || view === "topics";
			if (ctx.mode === "tui") return show(ctx, proposals, undefined, proposals ? tags : undefined);
			if (proposals) {
				const rows = list(ctx.cwd, "proposal", tags);
				return ctx.ui.notify(rows.map(row => `${clean(row.title)} · ${status(row)}`).join("\n") || "No proposals", "info");
			}
			const lines = grouped(list(ctx.cwd, "task"));
			ctx.ui.notify(lines.join("\n") || "No tasks", "info");
		},
	});
}
