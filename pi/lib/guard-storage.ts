import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { config, io, terminal, type Mission } from "./guard-controller.ts";
function canonical(path: string): string {
	const p = resolve(path);
	return existsSync(p) ? realpathSync(p) : join(canonical(dirname(p)), basename(p));
}
export class MissionStore {
	readonly dir: string;
	readonly sessionId: string;
	readonly workspace: string;
	private release?: () => void;
	private archived = 0;
	constructor(file: string, id: string, workspace: string) {
		this.workspace = realpathSync(workspace);
		this.sessionId = io.hash(`${canonical(file)}\n${id}`);
		this.dir = io.location(this.sessionId);
		const owner = io.processIdentity();
		if (!owner) throw Error("Cannot verify session owner");
		this.release = io.acquire(join(this.dir, "owner.lock"), { ...owner, instanceId: io.id() });
	}
	close() {
		this.release?.();
		this.release = undefined;
	}
	private path(id: string) {
		if (!/^[a-f0-9]{20}$/.test(id)) throw Error("Invalid mission identity");
		return io.privateDir(join(this.dir, id));
	}
	load(): Mission | null {
		const file = join(this.dir, "runtime.json");
		if (!existsSync(file)) return null;
		const saved = io.read(file);
		if (
			saved?.schema !== "mission/1" ||
			saved.workspace !== this.workspace ||
			saved.sessionId !== this.sessionId ||
			!Number.isSafeInteger(saved.archived) ||
			saved.archived < 0 ||
			saved.digest !== io.hash(JSON.stringify([saved.active, saved.archived]))
		)
			throw Error("Invalid Guard checkpoint");
		this.archived = saved.archived;
		const m = saved.active;
		if (m === null) return null;
		if (
			!["pending", "running", "blocked", "paused", "completed", "stopped"].includes(m.status) ||
			!Number.isFinite(m.nextAt) ||
			!Number.isSafeInteger(m.revision) ||
			!m.evaluation ||
			!m.eventCount
		)
			throw Error("Invalid mission");
		m.config = config(m.config);
		this.events(m, 0, 1);
		if (terminal(m)) {
			this.archive(m);
			return null;
		}
		return m;
	}
	private checkpoint(active: Mission | null) {
		const archived = this.archived;
		const data = {
			schema: "mission/1",
			sessionId: this.sessionId,
			workspace: this.workspace,
			active,
			archived,
			digest: io.hash(JSON.stringify([active, archived])),
		};
		if (Buffer.byteLength(JSON.stringify(data, null, 2)) >= 2097152) throw Error("Mission too large");
		io.write(join(this.dir, "runtime.json"), data);
	}
	// The checkpoint publishes the event. An interrupted write reuses the uncommitted index.
	save(m: Mission, event: string, details?: unknown) {
		if (!this.release) throw Error("Session closed");
		const index = ++m.eventCount;
		io.write(join(this.path(m.missionId), `event-${index}.json`), {
			index,
			at: Date.now(),
			event,
			status: m.status,
			reason: m.reason,
			issue: m.issue,
			runId: m.run?.runId,
			attemptId: m.attempt?.attemptId,
			details,
		});
		this.checkpoint(m);
		if (terminal(m)) this.archive(m);
	}
	private archive(m: Mission) {
		io.write(join(this.path(m.missionId), "mission.json"), m);
		io.write(join(this.dir, `history-${++this.archived}.json`), {
			missionId: m.missionId,
			name: m.config.name,
			status: m.status,
			reason: m.reason,
			at: Date.now(),
		});
		this.checkpoint(null);
	}
	history(offset = 0, limit = 20) {
		return this.page(this.archived, offset, limit, (n) => join(this.dir, `history-${n}.json`));
	}
	events(m: Mission, offset = 0, limit = 20) {
		return this.page(m.eventCount, offset, limit, (n) => join(this.path(m.missionId), `event-${n}.json`));
	}
	private page(total: number, offset: number, limit: number, file: (n: number) => string) {
		if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100)
			throw Error("Invalid page");
		const rows = [];
		for (let i = total - offset; i > Math.max(0, total - offset - limit); i--) {
			const row = io.read(file(i));
			if (!row) throw Error("History unavailable");
			rows.push(row);
		}
		return rows;
	}
	archivedMission(id: string): Mission {
		const m = io.read(join(this.path(id), "mission.json"));
		if (!m || m.missionId !== id || !terminal(m)) throw Error("Mission not found");
		return m;
	}
	evaluation(m: Mission, n: number) {
		if (!Number.isSafeInteger(n) || n < 1 || n > m.evaluation.count) throw Error("Invalid evaluation index");
		const data = io.read(join(this.path(m.missionId), `evaluation-${n}.json`));
		if (!data) throw Error("Evaluation unavailable");
		return data;
	}
	saveEvaluation(m: Mission, record: unknown) {
		if (Buffer.byteLength(JSON.stringify(record, null, 2)) > 1000000) throw Error("Evaluation too large");
		io.write(join(this.path(m.missionId), `evaluation-${++m.evaluation.count}.json`), record);
	}
}
