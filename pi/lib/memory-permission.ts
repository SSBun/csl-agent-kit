import { panelText } from "./panel-text.ts";
import { createRequire } from "node:module";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

const require = createRequire(import.meta.url);
const { control } = require("../../bin/memory/formation/control.js");
const { hash } = require("../../bin/memory/formation/queue.js");
type Pending = { id: string; job: string; state: string; error?: string };
type Proposal = {
	action: string; reason: string; scope: { kind: string; projectId?: string };
	before?: { content: string }; source: { excerpt: string };
	write: { input: { content: string; applicability?: string } };
};
type Status = {
	enabled: boolean; worker?: string; error?: string; review?: Pending[];
	counts?: { state: string; total: number }[];
	unresolved?: { id: string; state: string; error?: string }[];
};
const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
function status(ctx: ExtensionContext): Status {
	if (process.env.CSL_MEMORY_ENABLED === "0") return { enabled: false };
	return control("agent", ["status"], ctx.cwd);
}
function pending(s: Status) {
	return s.enabled ? (s.review ?? []).filter(r => r.state === "waiting" || r.state === "approved") : [];
}
function inspect(ctx: ExtensionContext, item: Pending): Proposal {
	const { changes } = control("agent", ["show", item.job], ctx.cwd);
	const row = changes.find((r: Pending) => r.id === item.id && r.state === item.state);
	if (!row || hash(row.proposal) !== item.id) throw new Error("Proposal changed");
	return row.proposal;
}

type Decision = { choice: "approve" | "reject"; item: Pending; proposal: Proposal };
function preview(ctx: ExtensionContext, s: Status) {
	const items = pending(s);
	const count = (key: string) => s.counts?.find(c => c.state === key)?.total ?? 0;
	const t = panelText();
	const tabs = [t("Overview"), `${t("Proposals")} (${items.length})`];
	return ctx.ui.custom<Decision | undefined>((tui, theme, keys, done) => {
		let tab = 0, index = 0, offset = 0, page = 1, expanded = false;
		let viewed: Decision["proposal"] | undefined;
		const select = (next: number) => {
			index = next;
			offset = 0;
			expanded = false;
			viewed = undefined;
			if (tab && items[index]) {
				try { viewed = inspect(ctx, items[index]); } catch { /* A concurrent decision can invalidate the selection. */ }
			}
		};
		const accent = (text: string) => theme.fg("accent", text);
		const muted = (text: string) => theme.fg("muted", text);
		const border = (text: string) => theme.fg("border", text);
		return {
			invalidate() {},
			handleInput(data) {
				if (keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) return done(undefined);
				if (matchesKey(data, "tab") || matchesKey(data, "shift+tab")) {
					tab = 1 - tab;
					select(index);
				} else if (tab && items.length > 1 && (matchesKey(data, "left") || matchesKey(data, "right"))) {
					select((index + (matchesKey(data, "left") ? -1 : 1) + items.length) % items.length);
				} else if (viewed && matchesKey(data, "d")) { expanded = !expanded; offset = 0; }
				else if (viewed && matchesKey(data, "a")) return done({ choice: "approve", item: items[index], proposal: viewed });
				else if (viewed && items[index].state === "waiting" && matchesKey(data, "r")) return done({ choice: "reject", item: items[index], proposal: viewed });
				else if (keys.matches(data, "tui.select.down")) offset++;
				else if (keys.matches(data, "tui.select.up")) offset--;
				else if (keys.matches(data, "tui.select.pageDown")) offset += page;
				else if (keys.matches(data, "tui.select.pageUp")) offset -= page;
				tui.requestRender();
			},
			render(width) {
				const w = Math.max(1, width - 4);
				const height = Math.max(7, Math.floor(tui.terminal.rows * .85) - 2);
				const line = (value: string) => {
					const text = truncateToWidth(value, w);
					return border("│ ") + text + " ".repeat(Math.max(0, w - visibleWidth(text))) + border(" │");
				};
				const nav = tabs.map((name, i) => i === tab ? accent(`[${name}]`) : muted(name)).join(w < 48 ? " " : "    ");
				const head = [theme.bold(`${t("CSL Agent Kit Memory")}   ·   ${t(s.enabled ? clean(s.worker ?? "Enabled") : "Off")}`),
					visibleWidth(nav) > w ? accent(`[${tabs[tab]}]`) : nav, border("─".repeat(w))];
				const body: string[] = [];
				const section = (name: string, value: string) => {
					body.push(muted(t(name).toUpperCase()), ...value.split("\n").flatMap(v => wrapTextWithAnsi(clean(v), w)), "");
				};
				let hint = "";
				if (!tab) {
					body.push(muted(t("Automatic learning").toUpperCase()), `  ${t(s.enabled ? "On · Silent" : "Off")}`, "", muted(t("JOBS")));
					for (const [label, n] of [["Active", count("pending") + count("running")], ["Completed", count("completed")], ["Failed", count("failed")], ["Paused", count("paused")]] as const) {
						const value = label === "Failed" && n ? theme.fg("error", String(n)) : accent(String(n));
						body.push(`  ${t(label)}${" ".repeat(Math.min(22, Math.max(10, w - 7)) - visibleWidth(t(label)))}${value}`);
					}
					if (s.error) section("Worker error", s.error);
					if (s.unresolved?.length) {
						body.push("", muted(t("UNRESOLVED JOBS")));
						for (const job of [...s.unresolved].reverse()) body.push(...wrapTextWithAnsi(`  ${job.id.slice(0, 8)}   ${clean(job.error ?? job.state)}`, w));
					}
				} else if (!viewed) {
					body.push(items.length ? "Proposal unavailable. Reopen Memory to refresh." : t("No pending proposals."));
				} else {
					const item = items[index], p = viewed, input = p.write.input;
					const retry = item.state === "approved";
					body.push(accent(`${index + 1}/${items.length}   ${clean(p.action)} · ${scopeLabel(ctx, p)}`), "");
					if (retry) section("Approved · save incomplete", item.error ?? "Write interrupted.");
					section("Proposed memory", input.content);
					section("Applies when", input.applicability ?? "No additional conditions");
					section("Before", p.before?.content ?? "No existing memory");
					section("Evidence", p.source.excerpt);
					section("Reason", p.reason);
					if (expanded) { section("Exact proposal", JSON.stringify(p, null, 2)); section("Proposal ID", item.id); }
					hint = `${items.length > 1 ? t("←→ Proposal   ") : ""}${t(retry ? "A Retry save" : "A Approve   R Reject")}   D ${t(expanded ? "Summary" : "Details")}`;
				}
				const foot = [...(hint ? wrapTextWithAnsi(hint, w) : []), t("↑↓ Scroll   Tab Views   Esc Close")].map(muted);
				while (head.length + foot.length + 3 > height && head.length > 1) head.shift();
				page = Math.max(1, height - head.length - foot.length - 2);
				offset = Math.max(0, Math.min(offset, body.length - page));
				const visible = Array.from({ length: page }, (_, i) => body[offset + i] ?? "");
				return [border(`╭${"─".repeat(w + 2)}╮`), ...[...head, ...visible, ...foot].map(line), border(`╰${"─".repeat(w + 2)}╯`)]
					.map(row => truncateToWidth(row, width));
			},
		};
	}, { overlay: true, overlayOptions: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } });
}

function scopeLabel(ctx: ExtensionContext, p: Proposal) {
	return p.scope.kind === "user" ? "User · all projects" : `Project · ${clean(p.scope.projectId ?? ctx.cwd)}`;
}

export async function reviewMemory(ctx: ExtensionContext, active: () => boolean) {
	try {
		const decision = await preview(ctx, status(ctx));
		if (!active() || !decision) return;
		const { item, choice, proposal: p } = decision;
		if (choice !== "approve" && (choice !== "reject" || item.state !== "waiting")) return;
		const title = item.state === "approved" ? "Retry saving this approved memory?" : choice === "approve" ? "Save this memory?" : "Reject this proposal?";
		if (!await ctx.ui.confirm(title, `${scopeLabel(ctx, p)} · ${clean(p.action)}\n${clean(p.write.input.content)}\nID ${item.id}`)) return;
		if (!active()) return;
		if (!pending(status(ctx)).some(r => r.id === item.id && r.job === item.job && r.state === item.state)) throw new Error("No longer pending");
		inspect(ctx, item);
		control("agent", [choice, item.id], ctx.cwd);
		ctx.ui.notify(choice === "approve" ? "Memory saved." : "Memory proposal rejected.", "info");
	} catch {
		if (active()) ctx.ui.notify("Could not complete memory review. Check memory agent status before retrying.", "warning");
	}
}
