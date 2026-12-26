import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { branchIndex, projectProposals } from "./task-references.ts";
import { grouped, taskPrefix } from "./task-projection.ts";
import { browseTasks } from "./task-browser.ts";
import { decideMemory, MEMORY_TAB, OPEN_MEMORY } from "./memory-permission.ts";
import { SOP_TAB } from "./sop-browser.ts";
import { projectArtifacts } from "./task-artifacts.ts";
import { clean, list, pages, status } from "./current-plan.ts";
import type { TaskRegion } from "./agent-activity.ts";
import type { AgentPanel } from "./workspace-preview.ts";

export function taskInteraction(pi: ExtensionAPI, refresh: () => void) {
	let session: ExtensionContext | undefined;
	let activity: Pick<AgentPanel, "session" | "agents"> | undefined;
	let viewed: string[] = [];
	let browsing = false;
	const unsubscribeMemory = pi.events.on(OPEN_MEMORY, data => {
		if (session?.mode === "tui" && session.sessionManager.getSessionId() === (data as { session: string }).session) void show(session, "memory");
	});
	async function show(ctx: ExtensionContext, proposals: boolean | "memory" | "sops" = false, key?: string, tags?: string, artifactQuery?: string, destination?: Parameters<NonNullable<TaskRegion["openTask"]>>[1]) {
		if (browsing) return;
		browsing = true;
		try {
			const data = pages(ctx.cwd, tags, () => activity && activity.session === ctx.sessionManager.getSessionId() ? activity.agents : []);
			const titles = data[0].map(({ key: id, title }) => ({ id, title }));
			data.push(projectArtifacts(ctx.cwd, titles, artifactQuery ?? "").map(resource => ({
				key: resource.label, title: resource.label, status: "", resource, detail: resource.preview,
			})));
			const { numbers } = branchIndex(ctx.sessionManager.getBranch());
			const labels = new Map(projectProposals(ctx.cwd).map(p => [p.id, p]));
			for (const row of data[0]) {
				row.title = taskPrefix(numbers, row.key, row.proposalId ? labels.get(row.proposalId) : undefined) + row.title;
			}
			for (const row of data[1]) {
				const label = labels.get(row.key)?.label;
				if (label) row.title = `${label} ${row.title}`;
			}
			data.push([]); // Load Memory only when the tab is visited.
			data.push([]); // Load SOPs only when the tab is visited.
			const tab = proposals === "memory" ? MEMORY_TAB : proposals === "sops" ? SOP_TAB : artifactQuery !== undefined ? 2 : proposals ? 1 : 0;
			if (key && !data[tab].some(row => row.key === key)) return ctx.ui.notify("Record unavailable", "warning");
			const branch = session;
			await browseTasks(ctx, data, tab, key, undefined, id => {
				if (!branch || branch !== session || id.startsWith("legacy:") || viewed[0] === id) return;
				viewed = [id, ...viewed.filter(key => key !== id)].slice(0, 3);
				refresh();
			}, decision => decideMemory(ctx, () => !!branch && branch === session, decision), destination);
		} catch (error) { ctx.ui.notify(clean(String(error)), "warning"); }
		finally { browsing = false; }
	}
	pi.registerCommand("proposals", {
		description: "Browse proposals or filter by tags, e.g. /proposals memory,pi",
		async handler(args, ctx) {
			const tags = args.trim() || undefined;
			if (ctx.mode === "tui") return show(ctx, true, undefined, tags);
			const rows = list(ctx.cwd, "proposal", tags);
			ctx.ui.notify(rows.map(row => `${clean(row.title)} · ${status(row)}`).join("\n") || "No proposals", "info");
		},
	});
	pi.registerCommand("memory-review", {
		description: "Open the Memory tab in Tasks",
		async handler(_args, ctx) { if (ctx.mode === "tui") await show(ctx, "memory"); },
	});
	pi.registerCommand("sops", {
		description: "Open the SOPs tab in Tasks",
		async handler(_args, ctx) { if (ctx.mode === "tui") await show(ctx, "sops"); },
	});
	pi.registerCommand("tasks", {
		description: "Browse tasks, /tasks memory, /tasks sops, /tasks artifacts [query] or /tasks proposals [tag,tag]",
		async handler(args, ctx) {
			if (ctx.mode === "tui" && args.trim() === "memory") return show(ctx, "memory");
			if (ctx.mode === "tui" && args.trim() === "sops") return show(ctx, "sops");
			if (/^artifacts(?:\s|$)/.test(args.trim())) {
				const query = args.trim().slice("artifacts".length).trim();
				if (ctx.mode === "tui") return show(ctx, false, undefined, undefined, query);
				const docs = projectArtifacts(ctx.cwd, list(ctx.cwd, "task"), query);
				return ctx.ui.notify(docs.map(doc => doc.label).join("\n") || (query ? "No matching artifacts" : "No artifacts"), "info");
			}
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
	return {
		show, get viewed() { return viewed; },
		update(panel: AgentPanel) { activity = { session: panel.session, agents: panel.agents }; },
		restore(ctx: ExtensionContext) { session = ctx; viewed = []; activity = undefined; },
		dispose() { session = undefined; activity = undefined; unsubscribeMemory(); },
	};
}
