import { lstatSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

// SQLite holds the OS lock for the lifetime of the transaction. Never replace or
// unlink the rendezvous file, even after cleanup. It contains no session data.
export function acquireArchive(root: string, key: string) {
	if (!/^[a-f0-9]{64}$/.test(key)) throw new Error("Invalid archive key");
	const dir = join(dirname(root), "pi-subagent-locks");
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	const stat = lstatSync(dir);
	if (!stat.isDirectory() || (process.platform !== "win32" && (stat.uid !== process.getuid?.() || (stat.mode & 0o077)))) {
		throw new Error("Unsafe subagent lock directory");
	}
	const path = join(dir, `${key}.sqlite`);
	const file = lstatSync(path, { throwIfNoEntry: false });
	if (file && (!file.isFile() || file.nlink !== 1 || (process.platform !== "win32" && (file.uid !== process.getuid?.() || (file.mode & 0o022))))) {
		throw new Error("Unsafe subagent lock file");
	}
	// Load only on persistent Pi paths. Memory-only sessions need no SQLite.
	const sqlite = process.getBuiltinModule?.("node:sqlite") as typeof import("node:sqlite") | undefined;
	if (!sqlite) throw new Error("Persistent subagents require Node with built-in SQLite");
	const db = new sqlite.DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout=0; BEGIN IMMEDIATE");
	} catch (error) {
		db.close();
		if ((error as { errcode?: number }).errcode === 5) return undefined; // SQLITE_BUSY
		throw error;
	}
	return () => db.close();
}
