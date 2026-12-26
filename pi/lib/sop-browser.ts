import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { BrowseRow } from "./task-browser.ts";
import { panelText } from "./panel-text.ts";

type Sop = {
	name: string;
	description: string;
	when_to_use: string;
	do_not_use_when?: string | string[];
	globs?: string[];
	aliases?: string | string[];
	category?: string;
	source: string;
	file: string;
};

export type SopRowMeta = {
	name: string;
	summary: string;
	badges: string[];
	group: string;
	search: string;
};

const require = createRequire(import.meta.url);
const candidatesPath = require.resolve("../../skills/meta/agent-sops/scripts/sop-candidates.js");
// Pi retains the CommonJS exports loaded at session start across /reload.
delete require.cache[candidatesPath];
const { loadScopedSops } = require(candidatesPath) as {
	loadScopedSops(options: { scope: "global" | "project"; workspace: string; quiet?: boolean }): Sop[];
};

export const SOP_TAB = 4;
const clean = (text: string) => text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");

function scopeSops(ctx: ExtensionContext, globalScope: boolean): Sop[] {
	return loadScopedSops({ scope: globalScope ? "global" : "project", workspace: ctx.cwd, quiet: true })
		.sort((a, b) => a.name.localeCompare(b.name));
}

function sopGroup(sop: Sop): string {
	return clean(typeof sop.category === "string" ? sop.category.trim() : "");
}

function displaySummary(sop: Sop): string {
	const description = clean(sop.description || "").trim();
	if (description) return description;
	return clean(sop.when_to_use || "").replace(/^Use when\s+/i, "").trim();
}

// Read on entry, never during scrolling or terminal redraws.
export function sopStats(ctx: ExtensionContext) {
	const count = (globalScope: boolean): number | undefined => {
		try { return scopeSops(ctx, globalScope).length; } catch { return undefined; }
	};
	return { project: count(false), global: count(true) };
}

function sopDetail(ctx: ExtensionContext, sop: Sop, globalScope: boolean): string {
	const t = panelText();
	let raw: string;
	try { raw = readFileSync(sop.file, "utf8"); }
	catch { return t("Unavailable"); }
	const body = raw
		.replace(/^\uFEFF/, "")
		.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "")
		.trim()
		.replace(/^#\s+[^\n]*\r?\n+/, "");
	const lines = [`# ${sop.name}`, ""];
	if (sop.description) lines.push(clean(sop.description), "");
	lines.push(`**${t("When to use")}** · ${clean(sop.when_to_use)}`);
	const exclusions = [sop.do_not_use_when ?? []].flat().filter((item): item is string => typeof item === "string" && !!item.trim());
	if (exclusions.length) lines.push("", `**${t("Do not use when")}**`, ...exclusions.map(item => `- ${clean(item)}`));
	if (sop.globs?.length) lines.push("", `**${t("Globs")}** · ${sop.globs.map(glob => `\`${glob}\``).join(" · ")}`);
	const group = sopGroup(sop);
	if (group) lines.push("", `**${t("Group")}** · ${t(group)}`);
	lines.push("", `**${t("Scope")}** · ${t(globalScope ? "Global" : "Project")} · **${t("Source")}** · ${t(sop.source)}`, "", "---", "");
	if (body) lines.push(body);
	return lines.join("\n");
}

export function sopPage(ctx: ExtensionContext, globalScope: boolean) {
	const t = panelText();
	const scope = t(globalScope ? "Global" : "Project");
	try {
		const current = scopeSops(ctx, globalScope);
		let other: Sop[] = [];
		try { other = scopeSops(ctx, !globalScope); } catch { /* Optional override hints. */ }
		const otherNames = new Set(other.map(sop => sop.name));
		const rows: BrowseRow[] = current.map(sop => {
			const group = sopGroup(sop);
			const badges: string[] = [];
			if (globalScope) badges.push(sop.source);
			if (globalScope && otherNames.has(sop.name)) badges.push("Overridden by project");
			if (!globalScope && otherNames.has(sop.name)) badges.push("Overrides global");
			const summary = displaySummary(sop);
			const meta: SopRowMeta = {
				name: sop.name,
				summary,
				badges,
				group,
				search: [sop.name, sop.description, sop.when_to_use, group, sop.source, ...[sop.aliases ?? []].flat()].join(" "),
			};
			const detail = () => sopDetail(ctx, sop, globalScope);
			return {
				key: `${globalScope ? "global" : "project"}:${sop.file}`,
				title: `${sop.name} · ${summary}`,
				status: "",
				detail,
				sections: () => [{ name: "SOP", body: detail() }],
				sop: meta,
			};
		});
		rows.sort((a, b) => {
			const left = a.sop!, right = b.sop!;
			const groupOrder = (group: string) => group ? 1 : 0;
			return groupOrder(left.group) - groupOrder(right.group)
				|| left.group.localeCompare(right.group)
				|| left.name.localeCompare(right.name);
		});
		return { rows, error: false };
	} catch {
		return {
			rows: [{ key: `unavailable-${globalScope}`, title: `${scope} · ${t("Unavailable")}`, status: "", detail: () => t("Unavailable") }],
			error: true,
		};
	}
}
