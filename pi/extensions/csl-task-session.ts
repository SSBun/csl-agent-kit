import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { TASK_FOCUS_ENTRY_TYPE } from "../lib/task-focus.ts";
import { branchIndex, projectProposals, sessionTasks, TASK_FOCUS_CHANGED } from "../lib/task-references.ts";

const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");

export default function cslTaskSession(pi: ExtensionAPI) {
	let session: ExtensionContext | undefined;
	let { focus, numbers } = branchIndex([]);
	function restore(ctx: ExtensionContext) {
		session = ctx;
		({ focus, numbers } = branchIndex(ctx.sessionManager.getBranch()));
	}
	pi.events.on('csl:guard-restore-focus',sessionId=>{
		if(session && sessionId===session.sessionManager.getSessionId()) {
			restore(session);
			pi.events.emit(TASK_FOCUS_CHANGED,sessionId);
		}
	});
	pi.on("session_start", (_event, ctx) => restore(ctx));
	pi.on("session_tree", (_event, ctx) => restore(ctx));
	pi.on("session_shutdown", () => {
		session = undefined;
		focus = undefined;
		numbers.clear();
	});
	function numberFor(id: string) {
		if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
		return numbers.get(id)!;
	}
	function resolveNumber(ctx: ExtensionContext, number: number) {
		const id = [...numbers].find(([, n]) => n === number)?.[0];
		if (!id) return undefined;
		return sessionTasks(ctx.cwd).find(row => row.id === id);
	}
	function setFocus(ctx: ExtensionContext, id?: string) {
		if (id && !sessionTasks(ctx.cwd).some(t => t.id === id)) throw new Error(`Unknown task: ${id}`);
		pi.appendEntry(TASK_FOCUS_ENTRY_TYPE, { taskId: id ?? null });
		focus = id;
		if (id) numberFor(id);
		try { pi.events.emit(TASK_FOCUS_CHANGED, ctx.sessionManager.getSessionId()); }
		catch { /* Observers cannot veto a recorded focus. */ }
	}
	pi.on("before_agent_start", (event, ctx) => {
		if (event.messageType !== "user") return;
		const match = /(?:\btasks?\b\s*(?:number\s*|no\.\s*)?|任务\s*(?:编号\s*)?|继续\s*(?=#)|\bcontinue\s+(?=#))#?([1-9]\d*)(?![\w-]|\.\d)/i.exec(event.prompt);
		const refs = new Set<string>();
		for (const hit of event.prompt.matchAll(/(?<![a-z0-9_-])([TP][1-9]\d*)(?![a-z0-9_-]|\.\d)/gi)) refs.add(hit[1].toUpperCase());
		if (match) refs.add(`T${match[1]}`);
		const resolved = new Map<string, string>();
		if (!refs.size) return;
		try {
			if ([...refs].some(key => key.startsWith("P"))) {
				for (const row of projectProposals(ctx.cwd)) resolved.set(row.label, `proposal ${row.id} (${row.status})`);
			}
			if ([...refs].some(key => key.startsWith("T"))) {
				for (const row of sessionTasks(ctx.cwd)) {
					const n = numbers.get(row.id);
					if (n) resolved.set(`T${n}`, `task ${row.id} (${row.status})`);
				}
			}
		} catch { /* Leave unavailable references unresolved. */ }
		const content = [...refs].map(key => `${key}: ${resolved.get(key) ?? "unresolved"}`).join("\n");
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
			const taskId = focus && sessionTasks(ctx.cwd).some(t => t.id === focus) ? focus : null;
			return { content: [{ type: "text", text: taskId ? `Focused task: ${taskId}` : "No focused task in this session." }],
				details: { taskId, storageSchema: "task-storage/v2" } };
		},
	});
	pi.registerCommand("task-focus", {
		description: "Focus a task by ID, show focus or clear focus",
		getArgumentCompletions: prefix => ["clear", ...sessionTasks(session?.cwd ?? process.cwd()).map(t => t.id)]
			.filter(id => id.startsWith(prefix)).map(value => ({ value, label: value })),
		async handler(args, ctx) {
			try {
				if (args.trim()) setFocus(ctx, args.trim() === "clear" ? undefined : args.trim());
				ctx.ui.notify(focus && sessionTasks(ctx.cwd).some(t => t.id === focus) ? `Focused task: ${focus}` : "No focused task", "info");
			} catch (error) { ctx.ui.notify(clean(String(error)), "warning"); }
		},
	});
}
