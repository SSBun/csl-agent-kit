import { createHash, randomUUID } from "node:crypto";
import { lstatSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import { generateUnifiedPatch, type ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { evidence, workspaceTools } from "./subagent-workspace.ts";

// Exact file grants only. No directory traversal, physical mutations or model tools.
export interface DraftScope {
	read?: readonly string[];
	edit?: readonly string[];
	create?: readonly string[];
}
interface Base { content: string; sha256: string; mode: number }
interface Entry { base?: Base; content: string; revision: number }
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

function text(value: string) {
	if (typeof value !== "string" || /[\0\uFFFD]/.test(value) || Buffer.from(value).toString() !== value) {
		throw new Error("Expected valid UTF-8 draft text");
	}
	return value;
}

function canonical(file: string) {
	if (typeof file !== "string" || /[\\:\x00-\x1f\x7f]/.test(file) || file.split("/").some(part =>
		!part || /[. ]$/.test(part) || /^\.git$/i.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part))) {
		throw new Error("Invalid draft path");
	}
	return file.normalize("NFC").toLowerCase();
}

export async function openDraft(ctx: ExtensionToolContext, scope: DraftScope, signal: AbortSignal, budget = { files: Infinity, bytes: Infinity }) {
	const id = randomUUID();
	const session = ctx.sessionManager.getSessionId();
	const root = realpathSync(ctx.cwd);
	const editable = new Set(scope.edit);
	const existing = new Set([...(scope.read ?? []), ...editable]);
	const creatable = new Set(scope.create);
	const dependencies = new Map<string, string>();
	const entries = new Map<string, Entry>();
	const loading = new Map<string, Promise<Entry>>();
	const lifetime = new AbortController();
	const active = AbortSignal.any([signal, lifetime.signal]);
	let revision = 0;
	function check() {
		active.throwIfAborted();
		if (session !== ctx.sessionManager.getSessionId() || root !== realpathSync(ctx.cwd)) throw new Error("Detached draft");
	}
	function absent(file: string) {
		const dir = evidence.resolveEntry(root, posix.dirname(file), true);
		if (lstatSync(join(dir, posix.basename(file)), { throwIfNoEntry: false })) throw new Error("Draft create target exists");
	}
	check();
	const names = new Set<string>();
	const folders = new Map<string, string>();
	for (const file of [...existing, ...creatable]) {
		const key = canonical(file);
		if (names.has(key) || folders.has(key)) throw new Error("Conflicting draft paths");
		names.add(key);
		for (let dir = posix.dirname(file); dir !== "."; dir = posix.dirname(dir)) {
			const folder = canonical(dir);
			if (names.has(folder) || (folders.has(folder) && folders.get(folder) !== dir)) throw new Error("Conflicting draft directory");
			folders.set(folder, dir);
		}
		if (creatable.has(file)) absent(file);
	}
	const access = await workspaceTools(ctx, [...existing], [], active, false);
	check();
	active.addEventListener("abort", () => { entries.clear(); loading.clear(); }, { once: true });

	// First observation pins the baseline. Simultaneous readers share a single host read.
	async function entry(file: string): Promise<Entry> {
		check();
		const saved = entries.get(file);
		if (saved) return saved;
		if (!existing.has(file)) throw new Error("File outside the draft view");
		let pending = loading.get(file);
		if (!pending) {
			pending = access.baseline(file).then(base => {
				check();
				const item = { base, content: text(base.content), revision: 0 };
				if (dependencies.has(file) && dependencies.get(file) !== base.sha256) throw new Error("Dependency changed");
				dependencies.set(file, base.sha256);
				entries.set(file, item);
				return item;
			}).finally(() => loading.delete(file));
			loading.set(file, pending);
		}
		return pending;
	}
	function find(fragment = "") {
		check();
		return [...new Set([...existing, ...entries.keys()])].filter(file => file.includes(fragment)).sort();
	}
	function ls(dir = ".") {
		const prefix = dir === "." ? "" : `${dir}/`;
		if (prefix) canonical(dir);
		const items = new Set<string>();
		for (const file of find()) {
			if (!file.startsWith(prefix)) continue;
			const child = file.slice(prefix.length);
			items.add(child.includes("/") ? child.slice(0, child.indexOf("/") + 1) : child);
		}
		return [...items].sort();
	}
	async function read(file: string) {
		const item = await entry(file);
		check();
		return { content: item.content, revision: item.revision, sha256: hash(item.content) };
	}
	async function search(literal: string) {
		if (!literal || /[\r\n]/.test(literal)) throw new Error("Expected a single-line search term");
		const start = revision;
		const matches: { file: string; line: number; text: string }[] = [];
		for (const file of find()) {
			const { content } = await read(file);
			check();
			if (revision !== start) throw new Error("Draft changed during search");
			content.split(/\r?\n/).forEach((line, index) => {
				if (line.includes(literal)) matches.push({ file, line: index + 1, text: line });
			});
		}
		return matches;
	}
	const grants = new Set(editable);
	function grant(file: string) {
		check();
		if (!existing.has(file)) throw new Error("Only an existing read grant may be upgraded");
		grants.add(file);
	}
	function reserve(file: string, content: string, base?: Base) {
		let count = 0, bytes = 0;
		function add(value: string, original?: Base) {
			if (value === original?.content) return;
			count++;
			bytes += Buffer.byteLength(value) + Buffer.byteLength(original?.content ?? "");
		}
		for (const [path, item] of entries) if (path !== file) add(item.content, item.base);
		add(content, base);
		if (count > budget.files || bytes > budget.bytes) throw new Error("Draft budget exceeded");
	}
	function create(file: string, content: string) {
		check();
		if (!creatable.has(file) || entries.has(file)) throw new Error("Draft creation not allowed");
		absent(file);
		reserve(file, text(content));
		entries.set(file, { content, revision: ++revision });
		return revision;
	}
	async function edit(file: string, expected: number, oldText: string, newText: string) {
		check();
		if (!grants.has(file) && !(creatable.has(file) && entries.has(file))) throw new Error("Draft edit not allowed");
		const item = await entry(file);
		check();
		if (item.revision !== expected) throw new Error("Stale draft revision");
		const at = item.content.indexOf(text(oldText));
		if (!oldText || at < 0 || at !== item.content.lastIndexOf(oldText)) throw new Error("Expected one exact draft match");
		if (oldText === newText) return item.revision;
		const next = item.content.slice(0, at) + text(newText) + item.content.slice(at + oldText.length);
		reserve(file, next, item.base);
		item.content = next;
		item.revision = ++revision;
		return item.revision;
	}
	function diff() {
		check();
		const files = [];
		for (const file of [...entries.keys()].sort()) {
			const item = entries.get(file)!;
			if (item.base?.content === item.content) continue;
			files.push({ file, operation: item.base ? "modify" as const : "create" as const,
				base: item.base ? { ...item.base } : null,
				proposed: { content: item.content, sha256: hash(item.content) }, revision: item.revision,
				patch: generateUnifiedPatch(file, item.base?.content ?? "", item.content) });
		}
		return { id, revision, files, dependencies: [...dependencies].map(([file, sha256]) => ({ file, sha256 })) };
	}
	function observe(file: string, sha256: string) {
		check();
		if (dependencies.has(file) && dependencies.get(file) !== sha256) throw new Error("Dependency changed");
		dependencies.set(file, sha256);
	}
	return { id, observe, grant, read, search, find, ls, create, edit, diff, discard: () => lifetime.abort() };
}
