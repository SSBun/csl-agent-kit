import { readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const directory = dirname(require.resolve("../../bin/tasks/store.js"));
let loaded: {
	revision: string;
	store: (...args: unknown[]) => any;
	verifyReview: (workspace: string, task: unknown) => void;
} | undefined;

// Pi can retain both this adapter and native CommonJS modules across reloads.
// Check before dispatch, never retry an operation that may have written data.
function runtime() {
	const revision = readdirSync(directory).filter(name => name.endsWith(".js")).sort().map(name => {
		const { ino, size, mtimeNs, ctimeNs } = statSync(join(directory, name), { bigint: true });
		return `${name}:${ino}:${size}:${mtimeNs}:${ctimeNs}`;
	}).join("|");
	if (loaded?.revision === revision) return loaded;

	// Invalidate all task dependencies together, including newly added validators.
	loaded = undefined;
	for (const file of Object.keys(require.cache)) {
		if (dirname(file) === directory) delete require.cache[file];
	}
	const { store } = require("../../bin/tasks/store.js");
	const { verifyReview } = require("../../bin/tasks/lifecycle.js");
	loaded = { revision, store, verifyReview };
	return loaded;
}

export function store(workspace: string, operation: string, kind?: string, key?: string, input?: unknown) {
	return runtime().store(workspace, operation, kind, key, input, true);
}

export function verifyReview(workspace: string, task: unknown) {
	return runtime().verifyReview(workspace, task);
}
