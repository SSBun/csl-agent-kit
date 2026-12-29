import type { Theme } from "@earendil-works/pi-coding-agent";
import { visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import type { Task } from "./current-plan.ts";
import { panelText } from "./panel-text.ts";
import { stateStyle } from "./task-dag.ts";
import { columns } from "./workspace-preview.ts";

type Row = { id: string; title: string; details: string[]; bullets?: boolean };
const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
export function localStamp(at: string) {
	const d = new Date(at);
	if (!Number.isFinite(d.getTime())) return clean(at);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function timeRange(t: Task) {
	const start = t.startedAt, end = t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : undefined);
	if (!start) return t.createdAt ? `${panelText()("Created")} · ${localStamp(t.createdAt)}` : "";
	const from = localStamp(start);
	if (!end) return from;
	const to = localStamp(end), seconds = Math.floor((Date.parse(end) - Date.parse(start)) / 1000);
	const duration = seconds >= 0 ? ` · ${seconds >= 60 ? Math.floor(seconds / 60) + "m " : ""}${seconds % 60}s` : "";
	return `${from} — ${from.slice(0,10) === to.slice(0,10) ? to.slice(11) : to}${duration}`;
}

export function workflowData(task: Task, warning?: string) {
	const t = panelText();
	const rows: Row[] = [];
	function add(id: string, title: string, details: string[], bullets = false) {
		if (details.length) rows.push({ id, title, details, bullets });
	}
	const a = task.alignmentTarget;
	if (a) {
		add("outcome", "Outcome", [a.outcome]);
		add("conditions", "Done when", a.doneWhen, true);
		add("boundaries", "Boundaries", a.boundaries ?? [], true);
	} else {
		add("outcome", "Outcome", task.targets.flatMap(goal => [goal.description, ...(goal.acceptanceCriteria ?? []).map(c => `• ${c}`)]));
		const scope = task.scope;
		add("scope", "Scope", typeof scope === "string" ? [scope] : Object.entries(scope ?? {}).flatMap(([k,v]) => v.map(s => `${t(k)} · ${s}`)));
	}
	add("background", "Background", Object.entries(task.background ?? {}).map(([k,v]) => `${t(k)} · ${v}`));
	if (task.summary) add("summary", "Summary", [task.summary]);
	else if (["blocked", "paused", "cancelled"].includes(task.status)) {
		const latest = task.nodes.filter(n => n.result || n.progress?.summary).sort((a,b) =>
			(b.finishedAt ?? b.progress?.at ?? "").localeCompare(a.finishedAt ?? a.progress?.at ?? "") || (b.progress?.seq ?? 0) - (a.progress?.seq ?? 0))[0];
		const text = latest?.result || latest?.progress?.summary;
		if (text) add("summary", "Latest progress", [text]);
	}
	const issues = [warning, task.reason, task.review?.unavailable, ...(task.reviewLedger?.entries.map(e => e.finding) ?? []), ...(task.review?.feedback?.findings ?? [])];
	add("issues", "Issues", [...new Set(issues.filter((s): s is string => !!s))], true);
	const limits = Object.values(task.results ?? {}).flatMap(r => typeof r === "string" ? [] : r.limitations ?? []);
	add("limits", "Limitations", [...new Set([...limits, ...(task.verification?.limitations ?? [])])], true);
	const links: { tab: number; key: string; label: string }[] = [];
	function link(tab: number, key?: string, label?: string) {
		if (key && !links.some(l => l.tab === tab && l.key === key)) links.push({ tab, key, label: `${t(tab ? "Proposal" : "Task")} · ${label || key}` });
	}
	link(0, task.parentId);
	for (const n of task.nodes) link(0, n.taskId, n.title);
	link(1, task.proposalId);
	for (const ref of task.references ?? []) if (ref.kind === "task" || ref.kind === "proposal") link(ref.kind === "task" ? 0 : 1, ref.id, ref.label);
	return { task, rows, links, time: timeRange(task), status: t(task.status.replaceAll("_", " ")) };
}
export type Workflow = ReturnType<typeof workflowData>;
export function overviewText(w: Workflow) {
	return [`# ${w.task.title}`, w.status, w.time, w.task.id, "## Task Target",
		...w.rows.map(r => `### ${r.title}\n\n${r.details.map(s => (r.bullets ? "- " : "") + s).join("\n")}`),
		...w.links.map(l => `↗ ${l.label}`)].filter(Boolean).join("\n\n");
}
export function reportLines(w: Workflow, width: number, theme: Theme) {
	const t = panelText();
	const lines: { text: string; index?: number }[] = [];
	const heading = (s: string) => `\x1b[38;2;255;120;165m${s}\x1b[0m`;
	const bullet = "\x1b[38;2;115;225;210m•\x1b[0m ";
	const [icon,color] = stateStyle(w.task.status, 0);
	const status = theme.fg(color, `${icon} ${w.status}`);
	function append(value: string, index?: number) {
		for (const text of wrapTextWithAnsi(value, width)) lines.push({ text, index });
	}
	append(theme.bold(clean(w.task.title)));
	const last = lines.at(-1);
	if (last && visibleWidth(last.text) + visibleWidth(status) + 2 <= width) last.text = columns(last.text, status, width);
	else append(status);
	for (const s of [w.time, w.task.id]) if (s) append(theme.fg("dim", s));
	lines.push({ text: "" });
	append(heading("Task Target"));
	for (const row of w.rows) {
		const target = ["outcome", "conditions", "boundaries", "scope"].includes(row.id);
		lines.push({ text: "" });
		append((target ? bullet : "") + heading(t(row.title)));
		for (const value of row.details) {
			const warning = row.id === "issues" || row.id === "limits";
			const prefix = row.bullets ? (warning ? theme.fg("warning", "! ") : bullet) : "";
			const parts = value.split(/\r?\n/).flatMap(s => wrapTextWithAnsi(clean(s), Math.max(2, width - (prefix ? 4 : 2))));
			parts.forEach((s,i) => lines.push({ text: "  " + (prefix && i ? "  " : prefix) + s }));
		}
	}
	if (w.links.length) { lines.push({ text: "" }); append(heading(t("Related"))); }
	w.links.forEach((link,index) => append(`↗ ${clean(link.label)}`, index));
	return lines;
}
