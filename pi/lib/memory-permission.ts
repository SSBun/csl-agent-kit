import { statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { BrowseRow } from "./task-browser.ts";
import { panelText } from "./panel-text.ts";

const require = createRequire(import.meta.url);
const { control } = require("../../bin/memory/formation/control.js");
const corePath = require.resolve("../../bin/memory/core.js");
// Pi can retain the pre-browser CommonJS exports across /reload.
if (!require(corePath).listActiveMemories) delete require.cache[corePath];
const { runMemory, listActiveMemories } = require(corePath);
const { hash } = require("../../bin/memory/formation/queue.js");

function databaseSize() {
	const home = process.env.CSL_AGENT_KIT_HOME || resolve(homedir(), ".csl-agent-kit");
	try {
		const bytes = statSync(resolve(home, "memory", "memory.sqlite")).size;
		const units = ["B", "KiB", "MiB", "GiB", "TiB"];
		let value = bytes, index = 0;
		while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
		return `${Number(value.toFixed(2))} ${units[index]}`;
	} catch { return "—"; }
}

// Read on entry, never during scrolling or terminal redraws.
export function memoryStats(ctx: ExtensionContext) {
	function active(user: boolean): number | undefined {
		try {
			const input = user ? { limit: 1, scope: { kind: "user" } } : { limit: 1 };
			return runMemory("inspect", input, { workspace: ctx.cwd }).data.stats.active;
		} catch { return undefined; }
	}
	const project = active(false), user = active(true);
	return { size: databaseSize(), project, user, total: project === undefined || user === undefined ? undefined : project + user };
}
type KnowledgeItem = {
	id: string; content: string; status: string; revision: number; basis: string;
	createdAt: string; updatedAt: string; applicability?: string;
	metadata?: { kind?: string; subject?: string; key?: string; value?: string; confidence?: string;
		needsVerification?: boolean; appliesTo?: Record<string, string[]> };
	sources: { type: string; uri: string; excerpt?: string }[];
};

function knowledgeDetail(ctx: ExtensionContext, id: string, user: boolean) {
	const t = panelText();
	const scope = { kind: user ? "user" : "project" };
	const item: KnowledgeItem = runMemory("get", { id, scope }, { workspace: ctx.cwd }).data.memory;
	if (item.status !== "active") return t("Unavailable");
	const meta = item.metadata ?? {};
	const lines = [item.content, ""];
	const field = (name: string, value?: string) => {
		if (value && value !== item.content) lines.push(`${t(name)}  ·  ${value}`);
	};
	field("Scope", t(user ? "User level" : "Current project"));
	field("Kind", meta.kind && t(meta.kind));
	field("Basis", t(item.basis));
	if (meta.needsVerification) lines.push(t("Needs verification"));
	field("Confidence", meta.confidence);
	field("Applies when", item.applicability);
	for (const [name, tags] of Object.entries(meta.appliesTo ?? {})) {
		if (Array.isArray(tags)) field(name, tags.join(" · "));
	}
	field("Subject", meta.subject);
	field("Key", meta.key);
	field("Value", meta.value);
	lines.push("");
	field("Created", new Date(item.createdAt).toLocaleString());
	field("Updated", new Date(item.updatedAt).toLocaleString());
	field("Revision", String(item.revision));
	field("ID", item.id);
	if (item.sources.length) lines.push("", `${t("Sources")} (${item.sources.length})`);
	for (const [i, source] of item.sources.entries()) {
		lines.push(`${i + 1}. ${t(source.type)} · ${source.uri}`);
		if (source.excerpt && source.excerpt !== item.content) lines.push(`   ${source.excerpt}`);
	}
	return lines.join("\n").split(/\r?\n/).map(clean).join("\n");
}

function knowledgeRows(ctx: ExtensionContext, user: boolean): BrowseRow[] {
	const t = panelText();
	const scope = t(user ? "Global" : "Project");
	try {
		const items: { id: string; content: string }[] = listActiveMemories(ctx.cwd, user);
		return items.map(item => {
			const body = item.content.split(/\r?\n/).map(clean).join(" ");
			const detail = () => knowledgeDetail(ctx, item.id, user);
			return { key: item.id, status: "", title: body, detail,
				sections: () => [{ name: `${scope} · ${t("Knowledge")}`, body: detail() }] };
		});
	} catch {
		return [{ key: `unavailable-${user}`, status: "", title: `${scope} · ${t("Unavailable")}`, detail: () => t("Unavailable") }];
	}
}

export const MEMORY_TAB = 3;
export const OPEN_MEMORY = "csl:tasks:open-memory";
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
export type MemoryAction = { item: Pending; proposal: Proposal };
export type MemoryDecision = MemoryAction & { choice: "approve" | "reject" };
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
function scopeLabel(ctx: ExtensionContext, p: Proposal) {
	return p.scope.kind === "user" ? "User · all projects" : `Project · ${clean(p.scope.projectId ?? ctx.cwd)}`;
}

type Attempt = { attempt: number; outcome: string; error?: string; elapsedMs?: number; detail?: string;
	events?: { stage: string; stopReason?: string }[]; candidate?: { rule?: string } };
function jobDetail(ctx: ExtensionContext, id: string) {
	const t = panelText();
	const { job, logs } = control("agent", ["show", id], ctx.cwd) as {
		job: { state: string; error?: string; model?: string; attempts: number; created: number }; logs?: Attempt[];
	};
	const lines = [job.error ?? job.state, id, new Date(job.created).toLocaleString(),
		`${t("Model")} · ${job.model ?? "—"}`, `${t("Attempts")} · ${job.attempts}`, ""];
	if (job.error === "MODEL_FAILED") lines.push(t("Check model availability and connectivity before retrying."));
	else if (job.error === "EVIDENCE_MISMATCH") lines.push(t("The citation did not pass validation. Check the source and quote before retrying."));
	else if (job.state === "paused") lines.push(t("Check whether automatic learning is enabled."));
	lines.push("", t("Diagnostics"));
	if (!logs?.length) lines.push(t("No retained logs for this job."));
	for (const log of [...(logs ?? [])].reverse()) {
		const last = log.events?.at(-1);
		lines.push([`#${log.attempt ?? "—"}`, log.error ?? log.outcome, last?.stage, last?.stopReason,
			log.elapsedMs != null ? `${log.elapsedMs} ms` : undefined].filter(Boolean).join(" · "));
		if (log.candidate?.rule || log.detail) lines.push([log.candidate?.rule, log.detail].filter(Boolean).join(" · "));
	}
	if (/^[a-f0-9]{64}$/.test(id)) {
		lines.push("", t("Inspect logs"), `csl-agent-kit memory agent show ${id} --json`);
		if (job.state === "failed" || job.state === "paused") lines.push("", t("Retry may resend the original messages to the configured model."), `csl-agent-kit memory agent retry ${id} --json`);
	}
	return lines.join("\n");
}

export function memoryPage(ctx: ExtensionContext, globalScope: boolean) {
	const t = panelText();
	const row = (key: string, title: string, body: string): BrowseRow => ({ key, title, status: "", detail: () => body });
	let s: Status;
	try { s = status(ctx); } catch { return { rows: knowledgeRows(ctx, globalScope), state: t("Unavailable"), jobs: [], error: true }; }
	const items = pending(s);
	const count = (key: string) => s.counts?.find(c => c.state === key)?.total ?? 0;
	const jobs = [["Active", count("pending") + count("running")], ["Completed", count("completed")], ["Failed", count("failed")], ["Paused", count("paused")]] as const;
	const state = s.enabled ? t(clean(s.worker ?? "Enabled")) : t("Off");
	const rows: BrowseRow[] = [];
	if (!globalScope && s.error) rows.push(row("worker-error", `${t("Worker error")} · ${clean(s.error)}`, clean(s.error)));
	for (const item of items) {
		try {
			const proposal = inspect(ctx, item);
			if (proposal.scope.kind !== (globalScope ? "user" : "project")) continue;
			const input = proposal.write.input;
			const retry = item.state === "approved";
			const title = `${t(retry ? "Approved · save incomplete" : "Proposed memory")} · ${clean(input.content)}`;
			const body = [`${clean(proposal.action)} · ${scopeLabel(ctx, proposal)}`,
				...(retry ? [clean(item.error ?? "Write interrupted.")] : []),
				`${t("Proposed memory")}\n${input.content}`, `${t("Applies when")}\n${input.applicability ?? "No additional conditions"}`,
				`${t("Before")}\n${proposal.before?.content ?? "No existing memory"}`, `${t("Evidence")}\n${proposal.source.excerpt}`,
				`${t("Reason")}\n${proposal.reason}`].join("\n\n");
			rows.push({ ...row(item.id, title, body), memory: { item, proposal }, sections: () => [
				{ name: "Summary", body }, { name: "Details", body: `${item.id}\n\n${JSON.stringify(proposal, null, 2)}` },
			] });
		} catch { if (!globalScope) rows.push(row(item.id, t("Proposed memory"), "Proposal unavailable. Reopen Memory to refresh.")); }
	}
	rows.push(...knowledgeRows(ctx, globalScope));
	if (globalScope) return { rows, state, jobs: [], error: false };
	for (const job of [...(s.unresolved ?? [])].reverse()) {
		const label = `${t(job.state === "failed" ? "Failed" : "Paused")} · ${job.id.slice(0, 8)} · ${clean(job.error ?? job.state)}`;
		rows.push({ key: job.id, title: label, status: "", detail: () => jobDetail(ctx, job.id) });
	}
	return { rows, state, jobs: s.counts ? jobs : [], error: false };
}

export async function decideMemory(ctx: ExtensionContext, active: () => boolean, decision: MemoryDecision) {
	try {
		if (!active()) return;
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
