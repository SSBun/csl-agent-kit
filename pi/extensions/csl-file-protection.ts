import { createHash } from "node:crypto";
import { constants, createReadStream, type BigIntStats } from "node:fs";
import { access, mkdir, open, readFile, lstat } from "node:fs/promises";
import {
	createEditToolDefinition, createReadToolDefinition, createWriteToolDefinition,
	detectSupportedImageMimeTypeFromFile, type ExtensionAPI,
} from "@earendil-works/pi-coding-agent";

type Version = { stamp: string; hash: string; through: number; lines: number };
type Versions = Map<string, Version>;
const digest = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
function stamp(s: BigIntStats) {
	return [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(":");
}
async function inspect(path: string) {
	try { return await lstat(path, { bigint: true }); }
	catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}
function retry(): never {
	throw new Error("Write blocked. Read the current file again, preserve external changes, then retry. Read all pages before replacing a file, or use edit for a targeted change.");
}
function regular(s: BigIntStats) {
	if (!s.isFile() || s.nlink !== 1n) throw new Error("Write blocked. Use a regular file without symbolic or hard links.");
}

// Version checks run inside Pi's per-file mutation queue. Do not truncate on open.
async function commit(path: string, content: string, versions: Versions, expected: Version | undefined,
	whole: boolean, active: () => boolean) {
	const current = await inspect(path);
	if (!active() || versions.get(path) !== expected) retry();
	if (current) {
		regular(current);
		if (!expected || stamp(current) !== expected.stamp || (whole && expected.through < expected.lines)) retry();
	} else if (expected || !whole) retry();
	const file = await open(path, current ? constants.O_RDWR | (constants.O_NOFOLLOW ?? 0) : "wx+");
	try {
		if (expected && digest(await file.readFile()) !== expected.hash) retry();
		const stat = await file.stat({ bigint: true });
		regular(stat);
		const target = await inspect(path);
		if (!active() || !target || stamp(target) !== stamp(stat) || (expected && stamp(stat) !== expected.stamp)) retry();
		versions.delete(path);
		const bytes = Buffer.from(content);
		let offset = 0;
		while (offset < bytes.length) {
			const { bytesWritten } = await file.write(bytes, offset, bytes.length - offset, offset);
			if (!bytesWritten) throw new Error("Incomplete write");
			offset += bytesWritten;
		}
		await file.truncate(bytes.length);
		const after = await file.stat({ bigint: true });
		const hash = digest(bytes);
		if (!active() || digest(await readFile(path)) !== hash || stamp(await lstat(path, { bigint: true })) !== stamp(after)) retry();
		const lines = content.split("\n").length;
		versions.set(path, { stamp: stamp(after), hash, lines, through: whole || expected?.through === expected?.lines ? lines : 0 });
	} finally { await file.close(); }
}

export default function fileProtection(pi: ExtensionAPI) {
	let versions: Versions = new Map();
	let visible: Versions = versions;
	// Nested tools (including candidate application) have their own read/write scope.
	const nested = new Map<string, Versions>();
	const parents = new Map<string, string>();
	function clearNested() { nested.clear(); parents.clear(); }
	pi.on("tool_call", event => {
		if (event.parentToolCallId) parents.set(event.toolCallId, event.parentToolCallId);
		else parents.delete(event.toolCallId);
	});
	function reset() { versions = new Map(); visible = versions; clearNested(); }
	pi.on("session_start", reset);
	pi.on("session_shutdown", reset);
	pi.on("session_tree", reset);
	pi.on("turn_start", () => { visible = new Map(versions); clearNested(); });
	pi.on("turn_end", () => { visible = versions; clearNested(); });
	function scope(id: string) {
		const root = parents.get(id);
		if (!root) return { state: versions, baseline: visible, active: (v: Versions) => versions === v };
		if (!nested.has(root)) nested.set(root, new Map());
		const state = nested.get(root)!;
		return { state, baseline: state, active: (v: Versions) => nested.get(root) === v };
	}
	const read = createReadToolDefinition(process.cwd());
	pi.registerTool({ ...read, defaultActive: false, async execute(id, input, signal, update, ctx) {
		const { state, active } = scope(id);
		let file = "", before: BigIntStats | undefined, lines = 1;
		const hash = createHash("sha256");
		function observe(bytes: Buffer) {
			hash.update(bytes);
			for (let i = bytes.indexOf(10); i !== -1; i = bytes.indexOf(10, i + 1)) lines++;
			return bytes;
		}
		const operations = {
			async access(path: string) { file = path; await access(path, constants.R_OK); before = await inspect(path); },
			detectImageMimeType: detectSupportedImageMimeTypeFromFile,
			async readFile(path: string) { return observe(await readFile(path)); },
			async *createReadStream(path: string) {
				const end = before?.isFile() && before.size > 0n ? Number(before.size) - 1 : undefined;
				for await (const chunk of createReadStream(path, { end })) yield observe(chunk);
			},
		};
		const result = await createReadToolDefinition(ctx.cwd, { operations }).execute(id, input, signal, update, ctx);
		if (!before?.isFile() || signal?.aborted || result.content.some(c => c.type !== "text")) return result;
		const after = await inspect(file);
		if (!after || stamp(before) !== stamp(after) || !active(state)) retry();
		const sum = hash.digest("hex"), prior = state.get(file);
		const start = input.offset ?? 1, cut = result.details?.truncation;
		const count = cut?.firstLineExceedsLimit ? 0 : cut?.outputLines ?? input.limit ?? lines;
		const priorEnd = prior?.stamp === stamp(after) && prior.hash === sum ? prior.through : 0;
		const through = start <= priorEnd + 1 ? Math.max(priorEnd, Math.min(lines, start + count - 1)) : priorEnd;
		if (Number.isSafeInteger(count) && Number.isSafeInteger(start) && count > 0 && start >= 1 && start <= lines) {
			state.set(file, { stamp: stamp(after), hash: sum, through, lines });
		}
		return result;
	} });
	const guidance = "Read existing files before modifying them. After a session resume, read again. Prefer edit to preserve unrelated changes.";
	const write = createWriteToolDefinition(process.cwd());
	pi.registerTool({ ...write, defaultActive: false, promptGuidelines: [...(write.promptGuidelines ?? []), guidance],
		async execute(id, input, signal, update, ctx) {
			const { state, baseline, active } = scope(id);
			const tool = createWriteToolDefinition(ctx.cwd, { operations: {
				async mkdir(dir) { await mkdir(dir, { recursive: true }); },
				writeFile: (path, data) => commit(path, data, state, baseline.get(path), true, () => active(state) && !signal?.aborted),
			} });
			return tool.execute(id, input, signal, update, ctx);
		},
	});
	const edit = createEditToolDefinition(process.cwd());
	pi.registerTool({ ...edit, defaultActive: false, async execute(id, input, signal, update, ctx) {
		const { state, baseline, active } = scope(id);
		let expected: Version | undefined;
		const tool = createEditToolDefinition(ctx.cwd, { operations: {
			access: path => access(path, constants.R_OK | constants.W_OK),
			async readFile(path) {
				expected = baseline.get(path);
				if (!expected || expected.stamp !== stamp(await lstat(path, { bigint: true }))) retry();
				const data = await readFile(path);
				if (digest(data) !== expected.hash) retry();
				return data;
			},
			writeFile: (path, data) => commit(path, data, state, expected, false, () => active(state) && !signal?.aborted),
		} });
		return tool.execute(id, input, signal, update, ctx);
	} });
}
