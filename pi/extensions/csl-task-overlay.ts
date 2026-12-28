import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT, type PanelContent } from "../lib/panel.ts";
import { AGENT_PANEL_EVENT, type AgentPanel } from "../lib/workspace-preview.ts";
import { branchIndex, TASK_FOCUS_CHANGED } from "../lib/task-references.ts";
import { taskInteraction } from "../lib/task-interaction.ts";
import { projectGroups, projectTasks, workerActivity } from "../lib/task-projection.ts";
import { header, renderTasks } from "../lib/task-renderer.ts";

export default function cslTaskOverlay(pi: ExtensionAPI) {
	let session: ExtensionContext | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;
	let mainRunning = false;
	let workers = workerActivity([]);
	const browser = taskInteraction(pi, refresh);
	function publish(content: PanelContent) {
		try { pi.events.emit(PANEL_SECTION_EVENT, { id: "tasks", content }); }
		catch { /* The optional panel may already be gone. */ }
	}
	function refresh() {
		const ctx = session;
		if (!ctx?.hasUI) return;
		try {
			if (ctx.mode !== "tui") {
				const lines = projectGroups(ctx.cwd);
				return publish(lines.length ? lines : undefined);
			}
			// An agent run is necessary: compaction can also make isIdle() false.
			// Recheck on every refresh in case the end event was missed.
			if (mainRunning && ctx.isIdle?.()) mainRunning = false;
			const branch = branchIndex(ctx.sessionManager.getBranch());
			const view = projectTasks(ctx.cwd, branch, browser.viewed, mainRunning, workers);
			if (!view) return publish(undefined);
			publish((_tui, theme) => renderTasks(view, theme, {
				openTask(id, destination) { if (ctx === session) void browser.show(ctx, false, id === header ? undefined : id, undefined, undefined, destination); },
				openTopic(id) { if (ctx === session) void browser.show(ctx, true, id || undefined); },
			}));
		} catch (error) {
			if (!String(error).includes("busy")) publish([`⚠ ${String(error).replace(/[\x00-\x1f\x7f-\x9f]/g, " ").slice(0, 160)}`]);
		}
	}
	const offActivity = pi.events.on(AGENT_PANEL_EVENT, data => {
		const panel = data as AgentPanel;
		if (!session?.hasUI || !Array.isArray(panel?.agents) || panel.session !== session.sessionManager.getSessionId()) return;
		browser.update(panel);
		const next = workerActivity(panel.agents);
		if (next.size === workers.size && [...next].every(([id, state]) => workers.get(id) === state)) return;
		workers = next;
		refresh();
	});
	const offReady = pi.events.on(PANEL_READY_EVENT, refresh);
	const offFocus = pi.events.on(TASK_FOCUS_CHANGED, id => {
		if (session?.hasUI && id === session.sessionManager.getSessionId()) refresh();
	});
	function restore(ctx: ExtensionContext) {
		session = ctx;
		workers = workerActivity([]);
		mainRunning = false;
		browser.restore(ctx);
		refresh();
	}
	pi.on("session_start", (_event, ctx) => {
		clearInterval(timer);
		restore(ctx);
		if (ctx.hasUI) { timer = setInterval(refresh, 5000); timer.unref?.(); }
	});
	pi.on("session_tree", (_event, ctx) => restore(ctx));
	function activity(ctx: ExtensionContext, running: boolean) {
		if (!session?.hasUI || session.sessionManager.getSessionId() !== ctx.sessionManager.getSessionId()) return;
		mainRunning = running;
		refresh();
	}
	pi.on("agent_start", (_event, ctx) => activity(ctx, true));
	pi.on("agent_end", (_event, ctx) => activity(ctx, false));
	pi.on("agent_settled", (_event, ctx) => activity(ctx, false));
	pi.on("session_shutdown", () => {
		clearInterval(timer);
		browser.dispose();
		offActivity(); offReady(); offFocus();
		if (session?.hasUI) publish(undefined);
		session = undefined;
	});
}
