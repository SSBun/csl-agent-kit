import { getMarkdownTheme, type Theme } from "@earendil-works/pi-coding-agent";
import { Markdown, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { flowLines, paintFlow, running, stateStyle } from "./task-dag.ts";
import { timeLine, type PlanData } from "./task-execution.ts";

type Line = { id: string; text: string; heading?: boolean; open?: boolean; state?: string; child?: string };
const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
const duration = (range: string) => range.split(" · ")[1] ?? "";
function progress({ completed, total }: PlanData["progress"], width: number, theme: Theme) {
	if (!total) return "";
	const count = `${completed}/${total}`;
	const length = Math.min(20, width - count.length - 1);
	if (length < 5) return count;
	const filled = Math.min(length, Math.max(0, Math.round(length * completed / total)));
	return theme.fg("accent", "█".repeat(filled)) + theme.fg("muted", "░".repeat(length - filled)) + " " + count;
}

function layout(data: PlanData, appendix: string, width: number, theme: Theme, expanded: Map<string, boolean>) {
	const lines: Line[] = [];
	const now = Date.now();
	const muted = (s: string) => theme.fg("muted", s);
	const wrap = (s: string, w: number) => wrapTextWithAnsi(clean(s), Math.max(2, w));
	function markdown(text: string, w: number) {
		const source = text.replace(/\r\n?/g, "\n").replaceAll("\t", "    ").replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, " ");
		try { return new Markdown(source, 0, 0, getMarkdownTheme()).render(w); }
		catch { return wrap(source, w); }
	}
	if (data.notice) {
		for (const part of wrap(`! ${data.state} · ${data.notice}`, width)) {
			lines.push({ id: ":notice", text: theme.fg("warning", part) });
		}
	}
	for (const b of data.blocks) {
		const id = b.node.id, child = b.node.taskId;
		const open = expanded.get(id) ?? (running(b.state) || b.state === "blocked" || b.state === "in review" || data.blocks.length === 1);
		const range = timeLine(b, now);
		const label = `${open ? "▾" : "▸"} ${child ? "Task · " : ""}${clean(b.node.title)}`;
		const flow = flowLines(b.flow, label, width, "");
		const rail = paintFlow(flow.hanging, undefined, 0, theme);
		const inner = Math.max(2, width - visibleWidth(flow.hanging));
		const add = (text: string) => lines.push({ id, child, text: rail + text });
		const meta = (text: string) => wrap(text, inner).forEach(s => add(muted(s)));
		for (const s of flow.before) lines.push({ id, child, text: paintFlow(s, undefined, 0, theme) });
		const suffix = [b.state, !open && duration(range)].filter(Boolean).join(" · ");
		const gap = width - visibleWidth(flow.body.at(-1)!) - visibleWidth(suffix);
		const status = theme.fg(stateStyle(b.state, 0)[1], suffix);
		if (gap >= 2) flow.body[flow.body.length - 1] += " ".repeat(gap) + status;
		flow.body.forEach((text, i) => lines.push({ id, child, text, state: b.state, heading: i === 0, open }));
		if (gap < 2) wrap(suffix, inner).forEach(s => add(theme.fg(stateStyle(b.state, 0)[1], s)));
		if (open && range) meta(range);
		if (b.waiting) meta(b.waiting);
		if (b.reason) {
			const blocked = b.state === "blocked";
			const reason = `${blocked ? "Blocker" : "Reason"}  ${clean(b.reason)}`;
			if (open) {
				add(theme.fg(blocked ? "error" : "muted", blocked ? "Blocker" : "Reason"));
				markdown(b.reason, inner).forEach(add);
			} else add(theme.fg(blocked ? "error" : "muted", truncateToWidth(reason, inner)));
		}
		if (open) {
			if (b.progress) add(progress(b.progress, inner, theme));
			b.progressLines.forEach(meta);
			if (b.result) { add(theme.bold("Result")); markdown(b.result, inner).forEach(add); }
			if (b.review) meta(`Review  ${b.review}`);
			b.refs.forEach(meta);
		} else if (b.result) add(muted(truncateToWidth(clean(b.result).trim(), inner)));
		for (const s of flow.after) lines.push({ id, child, text: paintFlow(s, undefined, 0, theme) });
	}
	function group(id: string, title: string, rows: () => string[]) {
		const open = expanded.get(id);
		lines.push({ id, heading: true, open, text: theme.bold(`${open ? "▾" : "▸"} ${title}`) });
		if (open) for (const text of rows()) lines.push({ id, text });
	}
	if (!data.blocks.length) lines.push({ id: ":empty", text: muted(`Atomic · ${data.atomicReason}`) });
	if (data.other.length) group(":refs", `Additional executions (${data.other.length})`, () => data.other.flatMap(s => wrap(s, width)));
	if (appendix) group(":history", `Previous plans (${data.revisions})`, () => markdown(appendix, width));
	return lines;
}

export class PlanView {
	private expanded = new Map<string, boolean>();
	private lines: Line[] = [];
	private cursor = 0;
	private top = 0;
	private header = 0;
	private follow = true;
	private data?: PlanData;
	private width = 0;
	private dirty = true;
	private requested?: string;
	focusNode(id: string) {
		this.follow = false;
		this.requested = id;
		this.invalidate();
	}
	invalidate() { this.dirty = true; }
	get child() { return this.lines[this.cursor]?.child; }
	move(delta: number, page = false) {
		this.follow = false;
		if (page) delta = Math.sign(delta) * Math.max(1, Math.abs(delta) - this.header);
		this.cursor = Math.max(0, Math.min(this.lines.length - 1, this.cursor + delta));
	}
	click(row: number) {
		if (row >= this.header && this.lines[this.top + row - this.header]) this.move(this.top + row - this.header - this.cursor);
	}
	private locate(cycle: boolean) {
		const active = this.lines.flatMap((l, i) => l.heading && running(l.state) ? [i] : []);
		const current = this.lines[this.cursor]?.id;
		const next = active.find(i => i > this.cursor && this.lines[i].id !== current);
		const target = (cycle ? next : active.find(i => this.lines[i].id === current)) ?? active[0] ?? this.lines.findIndex(l => l.heading && l.state === "blocked");
		if (target >= 0) { this.cursor = target; this.top = Math.max(0, target - 1); }
	}
	key(key: string) {
		if (key === "!" && this.data?.notice) {
			this.follow = false;
			this.cursor = this.top = 0;
			return true;
		}
		if (key === "f") { this.follow = true; this.locate(true); return true; }
		const line = this.lines[this.cursor];
		if (!line || ![" ", "e", "c"].includes(key)) return false;
		if (key === " " && !this.lines.some(l => l.id === line.id && l.heading)) return true;
		this.follow = false;
		for (const row of this.lines) if (row.heading && (key !== " " || row.id === line.id)) {
			this.expanded.set(row.id, key === "e" || (key === " " && !row.open));
		}
		this.cursor = Math.max(0, this.lines.findIndex(l => l.id === line.id && l.heading));
		this.invalidate();
		return true;
	}
	render(data: PlanData, appendix: string, width: number, size: number, frame: number, theme: Theme) {
		const w = Math.max(2, width - 2);
		if (this.dirty || data !== this.data || w !== this.width) {
			const id = this.lines[this.cursor]?.id;
			const within = this.cursor - this.lines.findIndex(l => l.id === id);
			const screenRow = this.cursor - this.top;
			if (this.data?.revision !== data.revision) this.expanded.clear();
			if (this.requested) this.expanded.set(this.requested, true);
			this.lines = layout(data, appendix, w, theme, this.expanded);
			const start = this.lines.findIndex(l => l.id === id);
			this.cursor = start < 0 ? 0 : this.lines[start + within]?.id === id ? start + within : start;
			this.top = Math.max(0, this.cursor - screenRow);
			if (this.requested) {
				const target = this.lines.findIndex(l => l.heading && l.id === this.requested);
				if (target >= 0) this.cursor = this.top = target;
				this.requested = undefined;
			} else if (this.follow && data.notice && this.data?.notice !== data.notice) {
				this.follow = false;
				this.cursor = this.top = 0;
			} else if (this.follow) this.locate(false);
			this.width = w; this.data = data; this.dirty = false;
		}
		const info = [`Plan v${data.revision}`, duration(timeLine(data, Date.now()))].filter(Boolean).join(" · ");
		const status = theme.fg(stateStyle(data.state, frame)[1], data.state);
		const alert = data.notice ? theme.fg("warning", "[!] ") : "";
		const head = [alert + status + "  " + theme.bold(clean(data.title))];
		head.push([progress(data.progress, width - info.length - 2, theme), info].filter(Boolean).join("  "));
		if (data.summary) head.push(...wrapTextWithAnsi(data.summary, w).map(s => theme.fg("muted", s)));
		if (data.graph) head.push(theme.fg("muted", "→ after   ⇒ depends on   ╪ crossing"));
		this.header = Math.min(head.length, Math.max(0, size - 2), Math.ceil(size / 2));
		const space = Math.max(1, size - this.header);
		this.top = Math.max(0, Math.min(this.lines.length - space, this.cursor, Math.max(this.top, this.cursor - space + 1)));
		let active = false;
		const body = this.lines.slice(this.top, this.top + space).map((row, i) => {
			const marker = this.top + i === this.cursor ? theme.fg("accent", "› ") : "  ";
			if (!row.state) return marker + row.text;
			active ||= running(row.state);
			const [icon, color] = stateStyle(row.state, frame);
			const text = paintFlow(row.text, row.state, frame, theme);
			return marker + (row.heading ? text.replace("╂", theme.fg(color, icon)) : text);
		});
		return { content: [...head.slice(0, this.header).map(s => truncateToWidth(s, width)), ...body], active, lineIndex: this.header + this.cursor - this.top };
	}
}
