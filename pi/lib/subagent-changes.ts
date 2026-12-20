import { createHash } from "node:crypto";
import type { Changes } from "./subagent-worker.ts";

export type Ref = { id: string; revision: number; digest: string };
export type Candidate = Changes & Ref & { runId: string; taskId?: string; status: "submitted" | "rejected" };
export const digest = (text: string) => createHash("sha256").update(text).digest("hex");
function seal(changes: Changes, runId: string, id = changes.id, revision = 1, taskId?: string): Candidate {
	const body = { id, revision, runId, ...(taskId && { taskId }), files: structuredClone(changes.files), dependencies: structuredClone(changes.dependencies) };
	return { ...body, digest: digest(JSON.stringify(body)), status: "submitted" };
}

export class ChangeBook {
	private records = new Map<string, Candidate>();
	constructor(saved: Candidate[] = []) {
		for (const item of saved) {
			if (!item.id || !item.runId || this.records.has(item.id) || !Array.isArray(item.files) || !item.files.length ||
				!["submitted", "rejected"].includes(item.status) || seal(item, item.runId, item.id, item.revision, item.taskId).digest !== item.digest) throw new Error("Invalid saved change set");
			this.records.set(item.id, structuredClone(item));
		}
	}
	snapshot() { return structuredClone([...this.records.values()]); }
	list() { return [...this.records.values()].map(({ files, ...metadata }) => ({ ...metadata, paths: files.map(f => f.file) })); }
	conflicts() {
		const items = this.list();
		const conflicts = [];
		for (const a of items) for (const b of items) {
			if (a.id === b.id || a.status !== "submitted" || b.status !== "submitted") continue;
			for (const file of a.paths) {
				if (b.paths.includes(file)) {
					if (a.id < b.id) conflicts.push({ writer: a.id, other: b.id, file, kind: "write-write" });
				} else if (b.dependencies?.some(dep => dep.file === file)) conflicts.push({ writer: a.id, other: b.id, file, kind: "write-read" });
			}
		}
		return conflicts;
	}
	get(ref: Ref) {
		const item = this.records.get(ref.id);
		if (!item || item.digest !== ref.digest || item.revision !== ref.revision) throw new Error("Missing or stale change set");
		return structuredClone(item);
	}
	submit(changes: Changes, runId: string, taskId?: string) {
		if (!changes.files.length) return;
		if (this.records.has(changes.id)) throw new Error("Duplicate submission");
		this.records.set(changes.id, seal(changes, runId, changes.id, 1, taskId));
	}
	update(action: "reject" | "discard" | "revise", ref: Ref, source?: Ref) {
		const old = this.get(ref);
		if (action === "discard") this.records.delete(old.id);
		else if (action === "reject") this.records.set(old.id, { ...old, status: "rejected" });
		else if (action === "revise" && source && old.status === "rejected") {
			const next = this.get(source);
			if (next.status !== "submitted") throw new Error("Revision requires a fresh submission");
			this.records.set(old.id, seal(next, next.runId, old.id, old.revision + 1, old.taskId ?? next.taskId));
			this.records.delete(next.id);
		} else throw new Error("Reject first and provide a replacement submission");
	}
}
