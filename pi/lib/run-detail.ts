import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import type { SessionRuns } from "./subagent-runtime.ts";
import { panelText } from "./panel-text.ts";
import { duration } from "./agent-activity.ts";
import { columns } from "./workspace-preview.ts";

// Treat retained model output as plain text. Opening the viewer never claims a result.
const clean = (s: string) => s.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, " ");
export async function showRun(ctx: ExtensionContext, owner: SessionRuns, id: string, current: () => boolean) {
	const t = panelText();
	await ctx.ui.custom<void>((tui, theme, keys, done) => {
		let offset = 0, limit = 0, page = 1;
		const scroll = (delta: number) => {
			offset = Math.max(0, Math.min(limit, offset + delta));
			tui.requestRender();
		};
		const timer = setInterval(() => { if (current()) tui.requestRender(); else done(); }, 1000);
		timer.unref?.();
		return {
			invalidate() {},
			dispose() { clearInterval(timer); },
			handleMouse(event: { type: string; wheelDelta?: number }) {
				if (event.type === "wheel") scroll(event.wheelDelta ?? 0);
				return { handled: true };
			},
			handleInput(data) {
				if (keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) return done();
				if (matchesKey(data, "ctrl+p") || keys.matches(data, "tui.select.up")) scroll(-1);
				if (matchesKey(data, "ctrl+n") || keys.matches(data, "tui.select.down")) scroll(1);
				if (matchesKey(data, "pageUp")) scroll(-page);
				if (matchesKey(data, "pageDown")) scroll(page);
			},
			render(width) {
				const run = current() && owner.panelDetail(id);
				if (!run) return [truncateToWidth(t("Run unavailable · Esc Close"), width)];
				const w = Math.max(2, width - 4);
				page = Math.max(1, Math.floor(tui.terminal.rows * .85) - 4);
				const text = [
					`${t("Run")}     ${id}`, `${t("Task")}    ${run.panelTaskId ?? t("Unlinked")}`, `${t("Model")}   ${run.model}`,
					`${t("Turns")}   ${run.turns}${run.turnLimit ? `/${run.turnLimit}` : ""} · ${run.toolCalls} calls · ${run.tool ?? "—"}`,
					`${t("Usage")}   ${run.usage.total} tokens · ${run.usage.estimatedUSD == null ? "cost unavailable" : `~$${run.usage.estimatedUSD.toFixed(4)}`}`,
					`${t("Elapsed")} ${run.startedAt ? duration(run.startedAt, run.finishedAt) : "—"} · ${run.delivery}`,
					`Health  ${run.health} · ${run.failure ?? run.status} · last activity ${new Date(run.lastActivityAt).toISOString()}`,
					`Budget  ${run.remaining.turns ?? "—"} turns · ${run.remaining.tokens ?? "—"} tokens · ${run.remaining.timeMs == null ? "—" : Math.ceil(run.remaining.timeMs / 1000) + "s"} remaining`,
					...(run.progress ? [`Progress  ${run.progress}`] : []),
					...(run.request ? [`Request  ${run.request.kind} · ${run.requestDelivery} · ${run.request.message}`] : []),
					...run.history.map(event => `${event.kind} · ${event.message}${event.decision ? ` · ${event.decision} (${event.replyMs}ms)` : ""}`),
					...run.changes.map(change => `Changes ${change.status} · ${change.paths.join(", ")}`),
					"", t(run.truncation ? "Result (partial)" : "Result"), run.error ?? "", run.review ? "Review feedback is available through the review workflow." : run.output || (run.finishedAt ? "No retained output" : "In progress"),
				];
				const lines = wrapTextWithAnsi(clean(text.join("\n")), w);
				limit = Math.max(0, lines.length - page);
				offset = Math.min(limit, offset);
				const frame = (s: string) => {
					const label = truncateToWidth(s, w);
					return `│ ${label}${" ".repeat(Math.max(0, w - visibleWidth(label)))} │`;
				};
				const rule = "─".repeat(w + 2);
				return [`╭${rule}╮`, frame(columns(theme.fg("accent", clean(`${run.role} · ${run.panelTitle || id.slice(0, 8)}`)), t(run.waitingForReply ? "Needs reply" : run.status), w)),
					...Array.from({ length: page }, (_, i) => frame(lines[offset + i] ?? "")),
					frame(theme.fg("muted", t("Esc Close · ↑↓ / Ctrl+P/N Scroll"))), `╰${rule}╯`].map(s => truncateToWidth(s, width));
			},
		};
	}, { overlay: true, overlayOptions: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } });
}
