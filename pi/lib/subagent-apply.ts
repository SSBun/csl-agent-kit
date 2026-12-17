import { lstatSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { digest, type Candidate, type Ref } from "./subagent-changes.ts";
import { acquireArchive } from "./subagent-lock.ts";
import { storageRoot } from "./subagent-inventory.ts";
import { evidence, workspaceTools } from "./subagent-workspace.ts";

export type Journal = Ref & { done: string[] };
type File = Candidate["files"][number];

export function currentFile(root: string, file: string) {
	if (!file || /[\\:\x00-\x1f\x7f]/.test(file) || file.split("/").some(p => !p || /[. ]$/.test(p) || /^\.git$/i.test(p))) throw new Error("Invalid candidate path");
	const directory = evidence.resolveEntry(root, posix.dirname(file), true);
	const path = join(directory, posix.basename(file));
	const stat = lstatSync(path, { throwIfNoEntry: false });
	if (!stat) return { path };
	if (stat.nlink !== 1 || !stat.isFile()) throw new Error("Unsafe application target");
	return { path, sha256: evidence.digestFile(evidence.resolveEntry(root, file)), mode: stat.mode & 0o7777 };
}
function inspect(root: string, item: File) {
	const { file, proposed, base } = item;
	if (digest(proposed.content) !== proposed.sha256 || (base && digest(base.content) !== base.sha256)) throw new Error("Invalid file digest");
	const now = currentFile(root, file);
	const state = base && now.mode !== base.mode ? "conflict" : now.sha256 === proposed.sha256 ? "target" :
		now.sha256 === base?.sha256 ? "original" : "conflict";
	return { file, path: now.path, state };
}

export function verifyDependencies(root: string, candidate: Candidate) {
	for (const dep of candidate.dependencies ?? []) {
		const written = candidate.files.find(f => f.file === dep.file);
		if (written?.base?.sha256 === dep.sha256) continue; // target validation covers the written baseline
		if (currentFile(root, dep.file).sha256 !== dep.sha256) throw new Error(`Dependency changed: ${dep.file}`);
	}
}

// Serialize even overlapping workspace roots within the same trusted CSL home.
export async function applyCandidate(ctx: ExtensionToolContext, candidate: Candidate, signal: AbortSignal,
	checkpoint: (journal?: Journal) => void, recovery: "inspect" | "acknowledge" | undefined, check: () => void) {
	const { id, revision, digest: version, files } = candidate;
	if (candidate.status !== "submitted") throw new Error("Candidate not submitted");
	const root = realpathSync(ctx.cwd), parent = ctx.sessionManager.getSessionId();
	function guard() {
		signal.throwIfAborted();
		if (ctx.sessionManager.getSessionId() !== parent || realpathSync(ctx.cwd) !== root) throw new Error("Detached workspace");
		check();
		if (!recovery) verifyDependencies(root, candidate);
	}
	const release = acquireArchive(storageRoot(), digest("CSL workspace application v1"));
	if (!release) throw new Error("Another workspace application is active");
	try {
		guard();
		const states = () => files.map(f => inspect(root, f));
		const before = states();
		if (recovery) {
			if (recovery === "acknowledge") {
				if (before.some(row => row.state === "conflict")) throw new Error("Resolve external content before acknowledgement");
				checkpoint();
			}
			return { status: recovery, files: before };
		}
		if (before.some(row => row.state === "conflict")) throw new Error("Workspace conflict");
		if (before.every(row => row.state === "target")) return { status: "already_applied" };
		if (!ctx.tools.some(tool => tool.name === "write")) throw new Error("Host write unavailable");
		const access = await workspaceTools(ctx, files.filter(f => f.base).map(f => f.file), [], signal, false);
		for (const f of files) if (f.base) await access.baseline(f.file);
		guard();
		if (states().some(row => row.state === "conflict")) throw new Error("Workspace changed during preflight");
		const journal: Journal = { id, revision, digest: version, done: [] };
		checkpoint(journal);
		for (const item of files) {
			guard();
			const row = inspect(root, item);
			if (row.state === "conflict") throw new Error("Workspace conflict during application");
			if (row.state === "original") {
				const outcome = await ctx.executeTool("write", { path: row.path, content: item.proposed.content }, { signal });
				guard();
				if (outcome.isError || inspect(root, item).state !== "target") throw new Error("Write not verified. Inspect recovery journal.");
			}
			journal.done.push(item.file);
			checkpoint(journal);
		}
		if (states().some(row => row.state !== "target")) throw new Error("Final verification failed");
		checkpoint();
		return { status: "applied", paths: journal.done };
	} finally { release(); }
}
