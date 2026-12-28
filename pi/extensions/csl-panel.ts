import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Container, Text, matchesKey, truncateToWidth, visibleWidth, type Component } from "@earendil-works/pi-tui";
import { AGENT_PANEL_EVENT, columns, type AgentPanel } from "../lib/workspace-preview.ts";
import { ActivityView, type TaskRegion } from "../lib/agent-activity.ts";
import { systemToolbar } from "../lib/system-toolbar.ts";
import { panelText } from "../lib/panel-text.ts";
import { PANEL_STATUS_EVENT, showPanelStatus } from "../lib/csl-settings.ts";
import { taskStatus } from "../lib/task-status.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT, type PanelSection } from "../lib/panel.ts";

/** Owns layout only. Each section owns its data and lifecycle. */
export default function cslPanel(pi: ExtensionAPI): void {
	const sections = new Map<PanelSection["id"], PanelSection["content"]>();
	const components = new Map<PanelSection["id"], { content: PanelSection["content"]; component: Component }>();
	let t = panelText();
	let showText = false;
	const proposalIcons: Record<string, string> = { draft: "○", accepted: "◆", implemented: "✓", deferred: "Ⅱ", dropped: "×" };
	let panel: AgentPanel | undefined;
	const activeAgents = () => panel && panel.session === context?.sessionManager.getSessionId()
		? panel.agents.filter(agent => agent.finished == null && !agent.queued &&
			["running", "slow", "stalled", "needs reply"].includes(agent.status ?? "running")) : [];
	const emptyTasks = () => ({ render: () => [] as string[], invalidate() {} });
	let toolbar: ReturnType<typeof systemToolbar> | undefined;
	const frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
	let frame = 0;
	let animationClock: ReturnType<typeof setInterval> | undefined;
	function animate(enabled: boolean) {
		if (!enabled) {
			clearInterval(animationClock);
			animationClock = undefined;
		} else if (!animationClock) {
			animationClock = setInterval(() => {
				frame = (frame + 1) % frames.length;
				requestRender?.();
			}, 100);
			animationClock.unref?.();
		}
	}
	let requestRender: (() => void) | undefined;
	let context: ExtensionContext | undefined;
	let redraw: (() => void) | undefined;
	let rebuild: (() => void) | undefined;
	async function details(ctx: ExtensionContext) {
		if (redraw || ctx.mode !== "tui") return;
		const translate = panelText();
		const view = new ActivityView();
		let clock: ReturnType<typeof setInterval> | undefined;
		try {
			await ctx.ui.custom<void>((tui, theme, keys, done) => {
				redraw = () => tui.requestRender();
				clock = setInterval(redraw, 1000);
				clock.unref?.();
				return {
					invalidate() {},
					dispose() { clearInterval(clock); },
					handleMouse: view.mouse.bind(view),
					handleInput(data) {
						if (keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) return done();
						if (keys.matches(data, "tui.select.down") || matchesKey(data, "ctrl+n")) view.scroll(1);
						if (keys.matches(data, "tui.select.up") || matchesKey(data, "ctrl+p")) view.scroll(-1);
						tui.requestRender();
					},
					render(width) {
						const task = components.get("tasks")?.component as TaskRegion | undefined;
						const rows = view.render(task ?? { render: () => [] }, panel, width, theme, !task, true, translate);
						return [...(rows.length ? rows : [translate("No current activity")]), theme.fg("muted", translate("↑↓ Scroll · Esc Close"))].map(line => truncateToWidth(line, width));
					},
				};
			}, { overlay: true, overlayOptions: { anchor: "center", width: "96%", maxHeight: "90%", margin: 1 } });
		} finally { clearInterval(clock); redraw = undefined; }
	}
	pi.registerCommand("workspace-activity", { description: "Inspect the current task and subagents", handler: (_args, ctx) => details(ctx) });
	const paint = () => {
		if (!context?.hasUI) return;
		if (context.mode !== "tui") {
			const ordered = [sections.get("tasks"), sections.get("guards")];
			context.ui.setWidget("csl-panel", ordered.flatMap(content => Array.isArray(content) ? content : []), { placement: "aboveEditor" });
			return;
		}
		redraw?.();
		if (!toolbar && !sections.size && !activeAgents().length) {
			animate(false);
			rebuild = undefined;
			context.ui.setWidget("csl-panel", undefined, { placement: "aboveEditor" });
			return;
		}
		if (rebuild) return rebuild();
		context.ui.setWidget("csl-panel", (tui, theme) => {
			requestRender = () => tui.requestRender();
			const container = new Container();
			function add(id: PanelSection["id"], content: NonNullable<PanelSection["content"]>) {
				try {
					let cached = components.get(id);
					if (cached?.content !== content) {
						cached = { content, component: Array.isArray(content) ? new Text(content.join("\n"), 0, 0) : content(tui, theme) };
						components.set(id, cached);
					}
					const component = cached.component;
					if (id !== "tasks") return container.addChild(component);
					const task = component as TaskRegion;
					let status: ReturnType<typeof taskStatus> | undefined;
					const proposalHits = new Map<number, { id: string; width: number }>();
					let agentX = 0, proposalX = 0, taskWidth = 0, taskHeight = 0;
					const agentHits = new Map<number, { id: string; width: number }>();
					let pressed: string | undefined;
					const section = {
						invalidate: () => component.invalidate(),
						handleMouse(event: { type: string; button: string; x: number; y: number }) {
							if (event.button !== "left") return;
							if (event.type === "press") pressed = undefined;
							if (event.x < 0) return;
							const proposal = proposalHits.get(event.y);
							if (proposal && event.x >= proposalX && event.x < proposalX + proposal.width) {
								const key = `proposal:${proposal.id}`;
								if (event.type === "press") pressed = key;
								if (event.type === "click" && pressed === key) {
									pressed = undefined;
									task.openTopic?.(proposal.id);
								}
								return { handled: true };
							}
							const agent = agentHits.get(event.y);
							if (agent && event.x >= agentX) {
								if (event.x >= agentX + agent.width) return;
								const key = `agent:${agent.id}`;
								if (event.type === "press") pressed = key;
								if (event.type === "click" && pressed === key && panel?.session === context?.sessionManager.getSessionId()) {
									pressed = undefined;
									panel?.open?.(agent.id || undefined);
								}
								return { handled: true };
							}
							if (event.x >= taskWidth || event.y >= taskHeight) return;
							const row = event.y - 1;
							const detail = status && row >= 0 && row < status.lines.length ? status : undefined;
							const listY = status && row >= status.lines.length ? event.y - status.lines.length + 1 : event.y;
							const id = detail ? detail.ids[row] : task.taskAt?.(event.x, listY);
							if (!id || (detail && event.x >= visibleWidth(detail.lines[row]))) return;
							const progress = detail && row === 0 && event.x >= detail.progressX;
							const node = detail?.nodes[row];
							const review = detail && row === 0 && event.x < 2 && task.summary?.status === "in_review";
							const key = progress ? `activity:${id}` : `${id}:${node ?? ""}:${!!review}`;
							if (event.type === "press") pressed = key;
							if (event.type === "click" && pressed === key) {
								pressed = undefined;
								if (progress && context) void details(context).catch(() => context?.ui.notify("Unable to open activity.", "warning"));
								else task.openTask?.(id, node ? { section: "Plan", node } : review ? { section: "Review" } : undefined);
							}
							return { handled: true };
						},
						render(width: number) {
							const agents = activeAgents();
							const count = 1 + (task.proposals?.length ? 1 : 0) + (agents.length ? 1 : 0);
							const split = width >= count * 28;
							const leftWidth = split ? Math.floor((width - 4 * (count - 1)) / count) : width;
							taskWidth = leftWidth;
							const icon = frames[frame];
							const lines = [...task.render(leftWidth, showText, t, icon)];
							status = task.summary ? taskStatus(task.summary, leftWidth, theme, showText, t, icon, task.runtime, agents) : undefined;
							// The focused task is first, immediately below the list heading.
							if (status) lines.splice(1, 1, ...status.lines);
							taskHeight = lines.length;
							const nextColumn = () => split ? lines.reduce((max, line) => Math.max(max, visibleWidth(line)), 0) + 4 : 0;
							function column(x: number, size: number, hits: typeof agentHits) {
								hits.clear();
								let y = x || !lines.length ? 0 : lines.length + 1;
								return (id: string, text: string) => {
									if (y > lines.length) lines.push("");
									const line = truncateToWidth(text, size);
									hits.set(y, { id, width: visibleWidth(line) });
									const left = lines[y] ?? "";
									lines[y++] = left + " ".repeat(Math.max(0, x - visibleWidth(left))) + line;
								};
							}
							function renderProposals() {
								proposalX = nextColumn();
								const proposalWidth = width - proposalX;
								const proposalLine = column(proposalX, proposalWidth, proposalHits);
								if (!task.proposals?.length) return;
								proposalLine("", theme.bold(theme.fg("accent", `${t("Project Proposals")} (${task.proposals.length})`)));
								for (const p of task.proposals.slice(0, 6)) {
									const tail = showText ? theme.fg("muted", `  ${t(p.status)}`) : "";
									const title = p.title.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
									proposalLine(p.id, truncateToWidth(`${proposalIcons[p.status] ?? "?"} ${title}`, Math.max(1, proposalWidth - visibleWidth(tail))) + tail);
								}
							}
							agentX = nextColumn();
							const agentWidth = leftWidth;
							const agentLine = column(agentX, agentWidth, agentHits);
							if (agents.length) agentLine("", theme.bold(theme.fg("accent", `${t("Subagents")} (${agents.length})`)));
							for (const a of agents) {
								const state = a.status ?? "running";
								const color = state === "running" ? "accent" : "warning";
								const clean = (value: string) => value.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
								const label = clean(`${a.role} · ${a.title || a.id.slice(0, 8)}`);
								const turns = a.limit ? `${a.turns}/${a.limit}` : String(a.turns);
								const seconds = Math.max(0, Math.floor((Date.now() - (a.started ?? a.created)) / 1000));
								const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
								const stateText = showText || state !== "running" ? theme.fg(color, t(state)) + " · " : "";
								agentLine(a.id, columns(`${theme.fg(color, state === "needs reply" ? "?" : icon)} ${label}`, stateText + theme.fg("muted", elapsed), agentWidth));
								const usage = `${turns} ${t(a.turns === 1 && !a.limit ? "turn" : "turns")} · ${a.tokens.toLocaleString("en-US")} tokens`;
								const tool = a.tool ? ` · ${clean(a.tool)}` : "";
								agentLine(a.id, theme.fg("muted", `  ${usage}${tool}`));
							}
							renderProposals();
							return lines;
						},
					};
					container.addChild(section);
				} catch (error) {
					container.addChild(new Text(`⚠ ${String(error).replace(/[\x00-\x1f\x7f-\x9f]/g, " ").slice(0, 200)}`, 0, 0));
				}
			}
			rebuild = () => {
				container.clear();
				const bar = toolbar;
				if (bar) container.addChild({ invalidate() {}, render: width => bar.render(width, theme) });
				const tasks = sections.get("tasks"), guards = sections.get("guards");
				if (tasks || activeAgents().length) add("tasks", tasks ?? emptyTasks);
				else components.delete("tasks");
				const region = components.get("tasks")?.component as TaskRegion | undefined;
				animate(!!(activeAgents().some(agent => agent.status !== "needs reply") || region?.animating));
				if (guards) add("guards", guards);
				tui.requestRender();
			};
			rebuild();
			return container;
		}, { placement: "aboveEditor" });
	};
	const unsubscribe = pi.events.on(PANEL_SECTION_EVENT, data => {
		const section = data as PanelSection;
		if (section.id !== "tasks" && section.id !== "guards") return;
		if (section.content === undefined) { sections.delete(section.id); components.delete(section.id); } else sections.set(section.id, section.content);
		paint();
	});
	const unsubscribeAgents = pi.events.on(AGENT_PANEL_EVENT, data => {
		const update = data as AgentPanel;
		if (!context?.hasUI || context.mode !== "tui" || context.sessionManager.getSessionId() !== update.session) return;
		panel = update;
		paint();
		update.handled = true;
	});
	const unsubscribeStatus = pi.events.on(PANEL_STATUS_EVENT, value => {
		t = panelText();
		showText = value === true;
		requestRender?.();
	});
	pi.on("session_start", (_event, ctx) => {
		t = panelText();
		try { showText = showPanelStatus(); }
		catch { showText = false; }
		toolbar?.dispose();
		requestRender = undefined;
		animate(false);
		toolbar = ctx.hasUI && ctx.mode === "tui" ? systemToolbar(() => requestRender?.()) : undefined;
		context = ctx;
		rebuild = undefined;
		pi.events.emit(PANEL_READY_EVENT, {});
		paint();
	});
	pi.on("session_shutdown", () => {
		redraw = undefined;
		toolbar?.dispose();
		toolbar = undefined;
		requestRender = undefined;
		animate(false);
		unsubscribeStatus();
		unsubscribeAgents();
		unsubscribe();
		if (context?.hasUI) context.ui.setWidget("csl-panel", undefined, { placement: "aboveEditor" });
		context = undefined; rebuild = undefined; panel = undefined; sections.clear(); components.clear();
	});
}
