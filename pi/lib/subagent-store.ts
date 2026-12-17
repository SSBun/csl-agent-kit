import { acquireArchive } from "./subagent-lock.ts";
import { createHash, randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const invalid = () => new Error("Invalid subagent archive. Preserve it for recovery before continuing.");

// Never derive a writable directory from a workspace, a prompt, or a Pi session header.
export function sessionStore(ctx: Pick<ExtensionContext, "cwd" | "sessionManager">, mode: "normal" | "preview" = "normal") {
	const identity = () => {
		const file = ctx.sessionManager.getSessionFile();
		if (!file) return;
		return digest(JSON.stringify([ctx.sessionManager.getSessionId(), resolve(file), realpathSync(ctx.cwd)]));
	};
	const key = identity();
	if (!key) return;
	const home = process.env.CSL_AGENT_KIT_HOME || join(homedir(), ".csl-agent-kit");
	const root = join(home, "sessions", "pi-subagents");
	const path = join(root, `${key}.json`);
	const check = () => {
		if (identity() !== key) throw new Error("Subagent session identity changed");
		for (const dir of [home, join(home, "sessions"), root]) {
			if (mode === "normal") mkdirSync(dir, { recursive: true, mode: 0o700 });
			const stat = lstatSync(dir);
			if (!stat.isDirectory() || (process.platform !== "win32" && (stat.uid !== process.getuid?.() || (stat.mode & (dir === root ? 0o077 : 0o022))))) throw new Error("Unsafe subagent archive directory");
		}
	};
	function read() {
		let fd: number;
		try { fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)); }
		catch (error) {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
			throw error;
		}
		try {
			const stat = fstatSync(fd);
			if (!stat.isFile() || stat.nlink !== 1 || (process.platform !== "win32" && (stat.uid !== process.getuid?.() || (stat.mode & 0o077)))) throw invalid();
			const entry = JSON.parse(readFileSync(fd, "utf8"));
			if (![1, 2].includes(entry?.version) || entry.key !== key || typeof entry.payload !== "string" || entry.sha256 !== digest(entry.payload)) throw invalid();
			return entry as { payload: string; sha256: string };
		} finally { closeSync(fd); }
	}
	try { check(); }
	catch (error) {
		if (mode === "preview" && (error as NodeJS.ErrnoException).code === "ENOENT") return;
		throw error;
	}
	const release = mode === "preview" ? undefined : acquireArchive(root, key);
	let closed = false;
	function close() {
		if (closed) return;
		closed = true;
		release?.();
	}
	let initial: ReturnType<typeof read>;
	try { initial = read(); }
	catch (error) { close(); throw error; }
	if (mode === "preview" && !initial) return;
	let version = initial?.sha256;
	function encode(data: object) {
		const parent = { id: ctx.sessionManager.getSessionId(), file: resolve(ctx.sessionManager.getSessionFile()!), cwd: realpathSync(ctx.cwd) };
		const payload = JSON.stringify({ ...data, parent });
		const sha256 = digest(payload);
		return { sha256, text: JSON.stringify({ version: 2, key, sha256, payload }) };
	}
	return {
		key, close, readOnly: !release,
		current() {
			check();
			const entry = read();
			if (entry?.sha256 !== version) throw new Error("Subagent archive changed. Reload before continuing.");
			return entry && JSON.parse(entry.payload);
		},
		bytes: (data: object) => Buffer.byteLength(encode(data).text),
		load(): unknown {
			const data = initial && JSON.parse(initial.payload);
			initial = undefined;
			return data;
		},
		check,
		save(data: object) {
			if (closed || !release) throw new Error("No write ownership for this subagent archive");
			check();
			const { text, sha256 } = encode(data);
			if (version === sha256) return;
			const temp = `${path}.${randomUUID()}.tmp`;
			const fd = openSync(temp, "wx", 0o600);
			try {
				try {
					writeFileSync(fd, text);
					fsyncSync(fd);
				} finally { closeSync(fd); }
				if (read()?.sha256 !== version) throw new Error("Subagent archive changed in another session");
				renameSync(temp, path);
				version = sha256;
			} finally {
				try { unlinkSync(temp); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
			}
		},
	};
}
