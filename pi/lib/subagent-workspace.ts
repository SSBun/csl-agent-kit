import { createRequire } from "node:module";
import { createHash, randomUUID, type Hash } from "node:crypto";
import { statSync } from "node:fs";
import { posix } from "node:path";
import { readdir, realpath, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const require = createRequire(import.meta.url);
export interface Observation { file: string; sha256: string; git?: string }
export const evidence = require("../../skills/meta/task-core-lib/shared/lib/workspace-evidence.js") as {
	resolveEntry(root: string, file: string, directory?: boolean): string;
	digestFile(path: string): string;
	gitIdentity(root: string, file: string): string;
	verifyAccess(root: string, entries: Observation[]): void;
};
const pageSize = 120;
const outputLimit = 16384;
const text = (value: string) => ({ content: [{ type: "text" as const, text: value }], details: {} });

// Route metadata operations through the host hooks. A call can consume exactly one pending operation.
const pending = new Map<string, { session: string; operation: string; path: string; perform: () => Promise<string> }>();
export function registerWorkspaceAccess(pi: ExtensionAPI) {
	pi.registerTool({
		name: "csl_workspace_access", label: "Subagent workspace access", exposure: "codemode",
		description: "Internal single-use authorization for a scoped directory or Git operation. Never call directly.",
		parameters: Type.Object({ ticket: Type.String(), operation: Type.String(), path: Type.String() }),
		async execute(_id, args, signal, _update, ctx) {
			const entry = pending.get(args.ticket);
			if (!entry || entry.session !== ctx.sessionManager.getSessionId() || entry.operation !== args.operation || entry.path !== args.path) {
				throw new Error("No matching workspace request");
			}
			pending.delete(args.ticket);
			signal?.throwIfAborted();
			return text(await entry.perform());
		},
	});
}

async function gitPage(root: string, file: string, diff: boolean, staged: boolean, offset: number, signal: AbortSignal) {
	// Only fixed read operations. Do not permit diff drivers, text conversion, hooks or optional index writes.
	const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
	const command = async (args: string[]) => {
		const child = spawn("git", ["--no-pager", "--no-optional-locks", "--literal-pathspecs", "-c", "core.fsmonitor=false", ...args, "--", file], {
			cwd: root, env: { ...env, GIT_TERMINAL_PROMPT: "0", GIT_NO_LAZY_FETCH: "1" }, signal, stdio: ["ignore", "pipe", "ignore"],
		});
		const end = new Promise<number | null>((resolve, reject) => {
			child.once("error", reject);
			child.once("close", resolve);
		});
		let result = "", skip = args[0] === "diff" ? offset : 0;
		child.stdout.setEncoding("utf8");
		child.stdout.on("data", (chunk: string) => {
			if (result.length <= outputLimit) result += chunk.slice(skip, skip + outputLimit + 1 - result.length);
			skip = Math.max(0, skip - chunk.length);
		});
		if (await end !== 0) throw new Error("Git inspection failed");
		return result;
	};
	const filter = await command(["check-attr", "-z", "filter"]);
	if (!filter.endsWith("\0unspecified\0") && !filter.endsWith("\0unset\0")) throw new Error("Git filters are not supported");
	const value = await command(diff ? ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "--ignore-submodules=all", ...(staged ? ["--cached"] : [])]
		: ["status", "--porcelain=v1", "--untracked-files=all", "--no-renames", "--ignore-submodules=all"]);
	return value.length > outputLimit ? `${value.slice(0, outputLimit)}\nContinue at offset ${offset + outputLimit}` : value || "No changes";
}

export async function workspaceTools(ctx: ExtensionToolContext, files: string[], directories: string[], signal: AbortSignal, review: boolean | "task", reads?: string[], overlay?: ReadonlyMap<string, string>) {
	const root = await realpath(ctx.cwd);
	const session = ctx.sessionManager.getSessionId();
	const explicit = new Set(files);
	const approvedReads = new Set<string>();
	const observed = new Map<string, Observation>();
	const inspected = new Set<string>();
	const readFiles = new Set<string>();
	// Task reviews track sequential reads only. Candidate and evaluator evidence stays pinned.
	const pinned = review === true;
	const covered = new Map<string, { line: number; column: number; hash?: Hash }>();
	const versions = new Map<string, string>();
	async function version(path: string) {
		const s = await stat(path, { bigint: true });
		return `${s.dev}:${s.ino}:${s.size}:${s.mtimeNs}:${s.ctimeNs}`;
	}
	const within = (name: string) => directories.some(dir => dir === "." || dir === name || name.startsWith(dir + "/"));
	function resolve(name: string, directory = false, requestedRead = false) {
		signal.throwIfAborted();
		if (ctx.sessionManager.getSessionId() !== session || !ctx.tools.some(tool => tool.name === "read") ||
			(!within(name) && (directory || (!explicit.has(name) && !(requestedRead && approvedReads.has(name)))))) throw new Error("Outside authorized scope");
		return evidence.resolveEntry(root, name, directory);
	}
	// Candidate paths have already passed currentFile and baseline checks.
	const proposed = new Map<string, string[]>();
	for (const [file, content] of overlay ?? []) {
		if (within(file) || explicit.has(file)) proposed.set(file, content.split("\n"));
	}
	for (const file of files) if (!proposed.has(file)) resolve(file);
	const directoryVersions = new Map<string, string>();
	function directoryVersion(dir: string) {
		const s = statSync(resolve(dir, true), { bigint: true });
		return `${s.dev}:${s.ino}:${s.mtimeNs}:${s.ctimeNs}`;
	}
	function checkDirectories() {
		for (const [dir, saved] of directoryVersions) {
			if (directoryVersion(dir) !== saved) throw new Error("Directory changed during review");
		}
	}
	for (const dir of directories) resolve(dir, true);

	class NonText extends Error {}
	async function host(name: string, args: object) {
		signal.throwIfAborted();
		const { result, isError } = await ctx.executeTool(name, args, { signal });
		signal.throwIfAborted();
		const block = result.content[0];
		if (!isError && name === 'read' && (result.content.some(part=>part.type==='image') || (block?.type==='text' && /[\0\uFFFD]/.test(block.text)))) throw new NonText('Binary file');
		if (isError || result.content.length !== 1 || block?.type !== "text" || /[\0\uFFFD]/.test(block.text)) {
			throw new Error("Host denied access or returned non-text");
		}
		return { value: block.text, truncation: result.details?.truncation };
	}
	async function metadata(operation: string, path: string, perform: () => Promise<string>) {
		const ticket = randomUUID();
		pending.set(ticket, { session, operation, path, perform });
		try { return (await host("csl_workspace_access", { ticket, operation, path })).value; }
		finally { pending.delete(ticket); }
	}
	function remember(operation: string, file: string) {
		const item = `${operation}:${file}`;
		if (reads && !reads.includes(item)) reads.push(item);
	}
	async function listDisk(dir: string) {
		const path = resolve(dir, true);
		if (ctx.tools.some(tool => tool.name === "ls")) {
			const { value, truncation } = await host("ls", { path, limit: 1000000 });
			if (truncation?.truncated || /entries limit reached|output truncated/i.test(value)) throw new Error("Incomplete directory listing");
			const names = [];
			for (const entry of value.split("\n")) {
				const directory = entry.endsWith("/");
				const name = `${dir === "." ? "" : dir + "/"}${directory ? entry.slice(0, -1) : entry}`;
				try { resolve(name, directory); } catch { continue; }
				names.push(name + (directory ? "/" : ""));
			}
			remember("ls", dir);
			return names;
		}
		const result = await metadata("ls", path, async () => {
			const entries = await readdir(resolve(dir, true), { withFileTypes: true });
			return JSON.stringify(entries.filter(e => (e.isDirectory() || e.isFile()) && !/^\.git$/i.test(e.name) && !/[\\:\x00-\x1f\x7f]/.test(e.name))
				.map(e => `${dir === "." ? "" : dir + "/"}${e.name}${e.isDirectory() ? "/" : ""}`).sort());
		});
		remember("metadata", dir);
		return JSON.parse(result) as string[];
	}
	async function list(dir: string) {
		if (!overlay) return listDisk(dir);
		const before = directoryVersions.get(dir) ?? directoryVersion(dir);
		const names = new Set(await listDisk(dir));
		if (before !== directoryVersion(dir)) throw new Error("Directory changed during listing");
		directoryVersions.set(dir, before);
		for (const file of proposed.keys()) if (posix.dirname(file) === dir) names.add(file);
		return [...names].sort();
	}
	async function* walk(dir: string): AsyncGenerator<string> {
		for (const name of await list(dir)) {
			if (name.endsWith("/")) yield* walk(name.slice(0, -1));
			else yield name;
		}
	}
	async function* targets(path?: string) {
		if (path) {
			if (explicit.has(path) || proposed.has(path)) yield path;
			else {
				if (!within(path)) throw new Error("Outside authorized scope");
				try { resolve(path); } catch { yield* walk(path); return; }
				yield path;
			}
			return;
		}
		yield* explicit;
		const seen = new Set(explicit);
		for (const dir of directories) for await (const file of walk(dir)) {
			if (!seen.has(file)) { seen.add(file); yield file; }
		}
	}
	async function page(file: string, start: number, diskOnly = false) {
		const lines = !diskOnly && proposed.get(file);
		if (lines) {
			signal.throwIfAborted();
			if (ctx.sessionManager.getSessionId() !== session || start > lines.length) throw new Error("Invalid overlay access");
			const end = start - 1 + pageSize;
			return { rows: lines.slice(start - 1, end), next: end < lines.length ? end + 1 : undefined };
		}
		const path = resolve(file, false, !diskOnly);
		const before = pinned ? await version(path) : undefined;
		const { value, truncation } = await host("read", { path, offset: start, limit: pageSize });
		remember("read", file);
		if (truncation?.firstLineExceedsLimit) throw new Error("Line exceeds Pi read limit");
		if (before) {
			if (versions.has(file) && versions.get(file) !== before) throw new Error("File changed during analysis");
			const current = resolve(file, false, !diskOnly);
			const sha256 = observed.get(file)?.sha256 ?? evidence.digestFile(current);
			if (before !== await version(current)) throw new Error("File changed during analysis");
			versions.set(file, before);
			if (!observed.has(file)) observed.set(file, { file, sha256 });
		}
		const notice = value.match(/\n\n\[(?:Showing lines [^\n]+|\d+ more lines in file\.) Use offset=(\d+) to continue\.\]$/);
		if (truncation?.truncated && !notice) throw new Error("Incomplete host read");
		const rows = (notice ? value.slice(0, notice.index) : value).split("\n");
		return { rows, next: notice ? Number(notice[1]) : undefined };
	}
	const tools: AgentTool[] = [];
	const pathArg = Type.String({ minLength: 1 });
	const offsetArg = Type.Optional(Type.Integer({ minimum: 0 }));
	function add<S extends import("typebox").TSchema>(name: string, description: string, parameters: S, fn: (args: Parameters<AgentTool<S>["execute"]>[1]) => Promise<string>) {
		const tool: AgentTool<S> = { name, label: name, description, parameters, executionMode: "sequential",
			async execute(_id, args) {
				try {
					const result = await fn(args);
					if (result.length > outputLimit + 256) throw new Error("Output exceeds page budget");
					if (name === "read") readFiles.add((args as { file: string }).file);
					return text(result);
				} catch { throw new Error("Scoped operation failed. Check authorization, range and file type."); }
			},
		};
		tools.push(tool);
	}
	add("read", "Read numbered lines. Follow the returned start and column to continue.", Type.Object({ file: pathArg, start: Type.Optional(Type.Integer({ minimum: 1 })), column: offsetArg }), async ({ file, start = 1, column = 0 }) => {
		const { rows, next } = await page(file, start);
		const cursor = covered.get(file) ?? { line: 1, column: 0, hash: pinned ? createHash("sha256") : undefined };
		const track = review && !proposed.has(file) && !inspected.has(file) && cursor.line === start && cursor.column === column;
		let result = "", end = next;
		for (const [i, row] of rows.entries()) {
			const chunk = row.slice(i ? 0 : column);
			const line = `${start + i}: ${chunk}\n`;
			if (line.length + result.length > outputLimit) {
				if (i) { end = start + i; break; }
				const length = /[\uD800-\uDBFF]/.test(chunk[outputLimit - 1] ?? "") ? outputLimit - 1 : outputLimit;
				const part = chunk.slice(0, length);
				if (part.length < chunk.length) {
					if (track) {
						cursor.hash?.update(part);
						cursor.column += length;
						covered.set(file, cursor);
					}
					return `${part}\nContinue at start ${start}, column ${column + length}`;
				}
			}
			result += line;
			if (track) {
				cursor.hash?.update(chunk);
				if (i + 1 < rows.length || next) cursor.hash?.update("\n");
				cursor.line++;
				cursor.column = 0;
			}
		}
		if (track) {
			covered.set(file, cursor);
			if (!end) {
				const hash = observed.get(file)?.sha256;
				if (!cursor.hash || cursor.hash.copy().digest("hex") === hash || cursor.hash.copy().update("\n").digest("hex") === hash) inspected.add(file);
				else throw new Error("Host content differs from file");
			}
		}
		return result + (end ? `Continue at start ${end}` : "");
	});
	async function output(values: AsyncIterable<string> | string[], offset: number) {
		let count = 0, result = "";
		for await (const line of values) {
			if (count < offset) { count++; continue; }
			if (result.length + line.length >= outputLimit || count - offset >= 80) return `${result}Continue at offset ${count}`;
			result += `${line}\n`; count++;
		}
		return result || "No matches";
	}
	add("ls", "List an authorized directory, using . only when explicitly granted.", Type.Object({ path: pathArg, offset: offsetArg }), async ({ path, offset = 0 }) => output(await list(path), offset));
	for (const name of ["find", "search"]) {
		add(name, `Literal ${name === "find" ? "path" : "text"} search. Optional path narrows the authorized scope.`, Type.Object({ query: Type.String({ minLength: 1, maxLength: 512 }), path: Type.Optional(pathArg), offset: offsetArg }), async ({ query, path, offset = 0 }) => {
			async function* matches() {
				for await (const file of targets(path)) {
					if (name === "find") { if (file.includes(query)) yield file; continue; }
					let start = 1;
					for (;;) {
						const text = await page(file, start).catch(error=>{if(error instanceof NonText)return undefined;throw error;});
						if(!text)break;
						const { rows, next } = text;
						for (const [i, row] of rows.entries()) {
							const at = row.indexOf(query);
							if (at >= 0) yield `${file}:${start + i}: ${row.slice(Math.max(0, at - 100), at + 300)}`;
						}
						if (!next) break;
						if (next <= start) throw new Error("Invalid continuation");
						start = next;
					}
				}
			}
			return output(matches(), offset);
		});
	}
	for (const name of ["git_status", "git_diff"]) {
		add(name, (overlay ? "Git baseline only, excludes candidate changes. " : "") + "Inspect one authorized file. Use staged for the index diff, offset for the next character page.", Type.Object({ file: pathArg, staged: Type.Optional(Type.Boolean()), offset: offsetArg }), async ({ file, staged = false, offset = 0 }) => {
			await page(file, 1, true);
			const item = observed.get(file);
			if (item) item.git ??= evidence.gitIdentity(root, file);
			const result = await metadata(name, resolve(file), async () => {
				resolve(file);
				return gitPage(root, file, name === "git_diff", staged, offset, signal);
			});
			remember(name, file);
			return overlay ? `Git baseline only (candidate excluded)\n${result}` : result;
		});
	}
	async function excerpt(file: string) {
		const { rows, next } = await page(file, 1);
		resolve(file, false, true);
		const body = rows.join("\n");
		return body.slice(0, outputLimit) + (next || body.length > outputLimit ? "\n[Excerpt truncated]" : "");
	}
	async function approveFile(file: string, approval: AbortSignal) {
		if (!review) throw new Error("Review access unavailable");
		approval.throwIfAborted();
		const wasGranted = approvedReads.has(file);
		approvedReads.add(file);
		try {
			const text = await excerpt(file);
			approval.throwIfAborted();
			return text;
		} catch (error) {
			if (!wasGranted) approvedReads.delete(file);
			throw error;
		}
	}
	async function reauthorize(onlyExcerpts = false) {
		for (const entry of reads ?? []) {
			const [operation, file] = entry.split(":");
			if (operation === "excerpt") {
				const path = evidence.resolveEntry(root, file, false);
				await host("read", { path, offset: 1, limit: 1 });
			} else if (onlyExcerpts) continue;
			else if (operation === "read") await host("read", { path: resolve(file), offset: 1, limit: 1 });
			else if (operation === "ls") await host("ls", { path: resolve(file, true), limit: 1 });
			else if (["metadata", "git_status", "git_diff"].includes(operation)) {
				const directory = operation === "metadata";
				const path = resolve(file, directory);
				if (directory && ctx.tools.some(tool => tool.name === "ls")) await host("ls", { path, limit: 1 });
				else await metadata(directory ? "ls" : operation, path, async () => "authorized");
			} else throw new Error("Unknown saved workspace operation");
		}
	}
	// Internal only. A display excerpt is never a valid draft baseline.
	async function baseline(file: string) {
		const path = resolve(file);
		const before = await version(path);
		const parts: string[] = [];
		for (let start = 1; ; ) {
			const { rows, next } = await page(file, start);
			parts.push(rows.join("\n"));
			if (next === undefined) break;
			if (next <= start || next !== start + rows.length) throw new Error("Invalid draft page boundary");
			start = next;
		}
		const content = parts.join("\n");
		const sha256 = createHash("sha256").update(content).digest("hex");
		const current = await stat(resolve(file));
		if (current.nlink !== 1 || before !== await version(resolve(file)) || sha256 !== evidence.digestFile(resolve(file))) {
			throw new Error("Draft requires a complete, stable, single-link text file");
		}
		return { content, sha256, mode: current.mode & 0o7777 };
	}
	return { tools, inspected, readFiles, observed, checkDirectories, resolve, reauthorize, excerpt, approveFile, baseline };
}
