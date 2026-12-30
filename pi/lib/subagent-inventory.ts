import { createHash, randomUUID } from "node:crypto";
import { builtins } from "./subagent-registry.ts";
import { acquireArchive } from "./subagent-lock.ts";
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";
const owned = (uid: number, mode: number, mask: number) => process.platform === "win32" || (uid === process.getuid?.() && !(mode & mask));

export function storageRoot() {
	const home = process.env.CSL_AGENT_KIT_HOME || join(homedir(), ".csl-agent-kit");
	if (!isAbsolute(home)) throw new Error("Use an absolute CSL_AGENT_KIT_HOME");
	const root = join(home, "sessions", "pi-subagents");
	for (const dir of [home, dirname(root), root]) {
		mkdirSync(dir, { recursive: true, mode: 0o700 });
		const stat = lstatSync(dir);
		if (!stat.isDirectory() || !owned(stat.uid, stat.mode, dir === root ? 0o077 : 0o022)) throw new Error("Unsafe storage directory");
	}
	return root;
}

function privateText(file: string) {
	const stat = lstatSync(file);
	if (!stat.isFile() || stat.nlink !== 1 || !owned(stat.uid, stat.mode, 0o077)) throw new Error("Unsafe file");
	const fd = openSync(file, flags);
	try {
		const current = fstatSync(fd);
		if (current.dev !== stat.dev || current.ino !== stat.ino) throw new Error("File changed");
		return readFileSync(fd, "utf8");
	} finally { closeSync(fd); }
}

export function retention(days?: number) {
	const file = join(storageRoot(), "retention-days");
	if (days === undefined) {
		try { days = Number(privateText(file)); }
		catch (e) { if (missing(e)) return 30; throw e; }
		if (Number.isSafeInteger(days) && days >= 1 && days <= 36500) return days;
		throw new Error("Invalid retention policy");
	}
	if (!Number.isSafeInteger(days) || days < 1 || days > 36500) throw new Error("Choose 1 to 36500 days");
	const temp = `${file}.${randomUUID()}`;
	writeFileSync(temp, String(days), { flag: "wx", mode: 0o600 });
	renameSync(temp, file);
	return days;
}

type Parent = { id: string; file: string; cwd: string };
function ownership(parent: Parent) {
	// A missing volume, unreadable directory or mismatching header is not proof of an orphan.
	try {
		const stat = lstatSync(parent.file);
		if (!stat.isFile()) return "unknown";
	} catch (e) {
		if (!missing(e)) return "unknown";
		return readdirSync(dirname(parent.file)).includes(basename(parent.file)) ? "unknown" : "orphaned";
	}
	const fd = openSync(parent.file, flags);
	try {
		const buffer = Buffer.alloc(65536);
		const line = buffer.subarray(0, readSync(fd, buffer)).toString("utf8").split("\n", 1)[0];
		const header = JSON.parse(line);
		return header.type === "session" && header.id === parent.id ? "present" : "unknown";
	} finally { closeSync(fd); }
}

export type StorageRow = {
	key: string; bytes: number; agents: number; archived: number; runs: number;
	owner: "unknown" | "present" | "orphaned"; eligible: boolean; stamp: string; label: string;
};

function inspect(root: string, key: string, current: string, cutoff: number): StorageRow {
	const file = join(root, `${key}.json`);
	const row: StorageRow = { key, bytes: 0, agents: 0, archived: 0, runs: 0, owner: "unknown", eligible: false, stamp: "", label: key.slice(0, 12) };
	try {
		const stat = lstatSync(file);
		if (!stat.isFile()) return row;
		row.bytes = stat.size;
		const raw = privateText(file);
		const entry = JSON.parse(raw);
		if (![1, 2].includes(entry.version) || entry.key !== key || typeof entry.payload !== "string" || hash(entry.payload) !== entry.sha256) return row;
		const { parent, conversations, runs, changes, application, consumers } = JSON.parse(entry.payload);
		if (!Array.isArray(conversations) || !Array.isArray(runs)) return row;
		row.agents = conversations.length;
		row.archived = conversations.filter(c => c.archivedAt > 0).length;
		row.runs = runs.length;
		if (entry.version !== 2 || !parent || typeof parent.id !== "string" || !parent.id || !isAbsolute(parent.file) || !isAbsolute(parent.cwd) ||
			hash(JSON.stringify([parent.id, parent.file, parent.cwd])) !== key) return row;
		if (!conversations.every(c => c.owner === parent.id && typeof c.id === "string" && c.id && Array.isArray(c.history) && Array.isArray(c.reads) && c.options && !c.options.review &&
			builtins.resumable(c.options.role) && (c.archivedAt === undefined || (Number.isSafeInteger(c.archivedAt) && c.archivedAt > 0))) ||
			!runs.every(r => r.agentId && r.runId && r.role && builtins.resumable(r.role))) return row;
		row.label = `${parent.id.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 36)} / ${row.label}`;
		const old = stat.mtimeMs <= cutoff && conversations.every(c => Number.isSafeInteger(c.lastActivity) && c.lastActivity > 0 && c.lastActivity <= cutoff && (c.archivedAt ?? 0) <= cutoff) &&
			runs.every(r => ["completed", "cancelled", "failed", "timed_out", "limit_reached", "interrupted"].includes(r.status) &&
				["collected", "delivered"].includes(r.delivery) && Number.isSafeInteger(r.finishedAt) && r.finishedAt > 0 && r.finishedAt <= cutoff);
		row.owner = ownership(parent);
		row.stamp = hash(JSON.stringify([root, stat.dev, stat.ino, stat.ctimeMs, raw]));
		const privateWork = consumers && Object.values(consumers).some((scope:any) =>
			!scope || scope.application || scope.changes?.length || scope.conversations?.length ||
			scope.communication?.some(item => !item.checked && item.delivery !== 'collected'));
		row.eligible = !privateWork && !application && (changes === undefined || (Array.isArray(changes) && !changes.length)) && old && parent.id !== current && row.owner !== "unknown" && (row.owner === "orphaned" || row.archived === row.agents);
	} catch { row.owner = "unknown"; row.eligible = false; }
	return row;
}

// Only management metadata crosses this boundary. No foreign runtimes are opened.
export function inventory(current: string) {
	const root = storageRoot();
	const days = retention();
	const cutoff = Date.now() - days * 86400000;
	const rows = readdirSync(root).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).sort()
		.map(name => inspect(root, name.slice(0, -5), current, cutoff));
	const candidates = rows.filter(row => row.eligible);
	return { rows, days, candidates, commit() {
		if (root !== storageRoot() || retention() !== days) throw new Error("Storage or policy changed. Preview again.");
		let deleted = 0, bytes = 0;
		for (const prior of candidates) {
			if (!/^[a-f0-9]{64}$/.test(prior.key)) continue;
			let release: ReturnType<typeof acquireArchive>;
			try {
				release = acquireArchive(root, prior.key);
				if (!release) continue;
				const now = inspect(root, prior.key, current, cutoff);
				if (!now.eligible || now.owner !== prior.owner || now.stamp !== prior.stamp) continue;
				unlinkSync(join(root, `${prior.key}.json`));
				deleted++;
				bytes += prior.bytes;
			} catch { /* Leave inaccessible entries intact and include them in the skipped count. */ }
			finally { release?.(); }
		}
		return { deleted, bytes, skipped: candidates.length - deleted };
	} };
}
