import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { workflowPreview } from "../lib/workflow-preview.ts";
import { complexPreview } from "../lib/complex-preview.ts";
import { browseTasks } from "../lib/task-browser.ts";
import { taskStatus } from "../lib/task-status.ts";
import { ActivityView, type TaskRegion } from "../lib/agent-activity.ts";
import { columns, type AgentActivity } from "../lib/workspace-preview.ts";

const scenes = [
	{ name: "workers", states: ["running", "running", "running", "running"] },
	{ name: "integrating", states: ["completed", "completed", "completed", "completed"] },
	{ name: "attention", states: ["completed", "failed", "needs reply", "queued"] },
] as const;
const assignments = ["Manage tests", "Compute metrics", "Compare pairs", "Generate reports"];
const widths = [0, 140, 120, 80, 48, 32];
function previewTask(scene: typeof scenes[number]): TaskRegion & Required<Pick<TaskRegion, "summary">> {
	const integrating = scene.name === "integrating";
	const blocked = scene.name === "attention";
	return {
		summary: {
			id: "demo", title: "Build the evaluation pipeline", topic: "Evals System",
			progress: `${integrating ? 4 : 2}/7 steps`, complete: false,
			plan: [
				{ title: "Inspect existing evaluations", state: "done" },
				{ title: "Define the shared data model", state: "done" },
				{ title: "Build evaluation modules", state: integrating ? "done" : blocked ? "blocked" : "active" },
				{ title: "Validate metrics", childId: "metrics", state: integrating ? "done" : "active" },
				{ title: "Integrate results", state: integrating ? "active" : "pending" },
				{ title: "Verify pipeline", childId: "verify", state: "pending" },
				{ title: "Publish report", state: "pending" },
			],
		},
		render: () => [],
	};
}

function workerPreview(scene: typeof scenes[number], now: number): AgentActivity[] {
	return scene.states.map((status, i) => {
		const queued = status === "queued";
		return {
			title: assignments[i], id: `demo-${i}`, taskId: "demo", role: "worker", status, queued,
			turns: queued ? 0 : i + 7, limit: 30, tokens: queued ? 0 : 14000 + i * 3200,
			created: now - 120000, started: queued ? undefined : now - 90000 - i * 4000,
			finished: status === "completed" || status === "failed" ? now : undefined,
			tool: status === "running" ? "edit" : undefined,
		};
	});
}

export default function workspacePreview(pi: ExtensionAPI) {
	const names = ["workflow", "complex", ...scenes.map(scene => scene.name)];
	pi.registerCommand("workspace-preview", {
		description: "Preview workflow stages, a complex task graph or simulated agent activity",
		getArgumentCompletions(prefix) {
			const entries = names.filter(name => name.startsWith(prefix.trimStart())).map(name => ({ value: name, label: name }));
			return entries.length ? entries : null;
		},
		async handler(args, ctx) {
			if (ctx.mode !== "tui") return ctx.ui.notify("Workspace preview requires Pi interactive mode.", "warning");
			const requested = args.trim();
			if (!requested || requested === "workflow") return workflowPreview(ctx);
			if (requested === "complex") {
				const pages = complexPreview();
				return browseTasks(ctx, pages, 0, pages[0][0]?.key);
			}
			let index = scenes.findIndex(s => s.name === requested);
			if (index < 0) return ctx.ui.notify(`Scenes: ${names.join(", ")}`, "info");
			let timer: ReturnType<typeof setInterval> | undefined;
			function stop() { clearInterval(timer); timer = undefined; }
			try {
				await ctx.ui.custom<void>((tui, theme, keys, done) => {
					const activity = new ActivityView();
					let size = 0, usage = true, detailed = false;
					function advance(delta: number) {
						index = (index + scenes.length + delta) % scenes.length;
						tui.requestRender();
					}
					return {
						invalidate() {},
						dispose: stop,
						handleInput(data) {
							if (keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) { stop(); return done(); }
							if (matchesKey(data, "right") || matchesKey(data, "tab") || keys.matches(data, "tui.select.down")) { stop(); return advance(1); }
							if (matchesKey(data, "left") || matchesKey(data, "shift+tab") || keys.matches(data, "tui.select.up")) { stop(); return advance(-1); }
							if (matchesKey(data, "enter")) { detailed = !detailed; tui.requestRender(); return; }
							if (data === "w" || data === "W") {
								const available = Math.floor((tui.terminal.columns || 0) * .96) - 4;
								do { size = (size + 1) % widths.length; }
								while (size && available > 0 && widths[size] >= available);
							} else if (detailed && (data === "t" || data === "T")) usage = !usage;
							else if (data === " ") {
								if (timer) stop();
								else timer = setInterval(() => advance(1), 2400);
							} else return;
							tui.requestRender();
						},
						render(width) {
							const inner = Math.max(1, width - 4);
							const actual = Math.min(inner, widths[size] || inner);
							const height = Math.max(1, Math.floor(tui.terminal.rows * .9) - 2);
							const dim = (s: string) => theme.fg("muted", s);
							const border = (s: string) => theme.fg("border", s);
							const scene = scenes[index];
							const panel = { session: "preview", agents: workerPreview(scene, Date.now()), handled: false };
							const task = previewTask(scene);
							const rows = detailed ? activity.render(task, panel, actual, theme, false, usage)
								: taskStatus(task.summary, actual, theme).lines;
							const offset = " ".repeat(Math.floor((inner - actual) / 2));
							const label = `${timer ? "▶" : "◆"} ${scene.name}  ${index + 1}/${scenes.length}`;
							const info = `${size ? widths[size] > inner ? "fit " : "" : "auto "}${actual} cols · ${rows.length} rows`;
							const header = columns(theme.fg("accent", theme.bold(label)), dim(inner < 46 ? `${actual}c` : info), inner);
							const toggle = detailed ? "Enter Status" : "Enter Details";
							const hints = inner >= 72 ? `← → Scene   ${toggle}   w Width   ${detailed ? `t Tokens ${usage ? "on" : "off"}   ` : ""}Space ${timer ? "Pause" : "Play"}   Esc Close` : `←→  ${toggle}  w Size  Esc`;
							const body = [header, ...rows.map(s => offset + truncateToWidth(s, actual))];
							if (height >= body.length + 4) body.unshift(theme.bold("Workspace preview") + dim("  ·  Simulated data"));
							if (height >= body.length + 6) {
								const rule = border("─".repeat(actual));
								body.push(offset + rule, offset + dim("› Message Pi…"), offset + rule);
							}
							body.push(dim(hints));
							const line = (s: string) => {
								const clipped = truncateToWidth(s, inner);
								return border("│ ") + clipped + " ".repeat(Math.max(0, inner - visibleWidth(clipped))) + border(" │");
							};
							if (height < body.length + 2) return body.slice(0, height).map(s => truncateToWidth(s, width));
							return [border(`╭${"─".repeat(inner + 2)}╮`), ...body.map(line), border(`╰${"─".repeat(inner + 2)}╯`)].map(s => truncateToWidth(s, width));
						},
					};
				}, { overlay: true, overlayOptions: { anchor: "center", width: "96%", maxHeight: "90%", margin: 1 } });
			} finally { stop(); }
		},
	});
}
