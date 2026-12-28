import { restoreFocusedTask } from "./task-focus.ts";
import { store } from "./task-store.ts";

export const TASK_FOCUS_CHANGED = "csl:task-focus-changed";
type Reference = { id: string; title: string; status: string; createdAt?: string };
export const sessionTasks = (cwd: string): Reference[] => store(cwd, "list", "task");

export function branchIndex(entries: readonly unknown[]) {
	const numbers = new Map<string, number>();
	const recent = new Set<string>();
	for (const entry of entries) {
		const id = restoreFocusedTask([entry]);
		if (!id) continue;
		if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
		recent.delete(id);
		recent.add(id);
	}
	return { focus: restoreFocusedTask(entries), numbers, recent: [...recent].reverse() };
}

export function projectProposals(cwd: string) {
	let rows: Reference[];
	try { rows = store(cwd, "list", "proposal"); }
	catch { return []; } // Labels are optional. The Proposals tab reports storage errors.
	// Number by creation, independently of activity, filtering and recent views.
	const ordered = [...rows].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "") || a.id.localeCompare(b.id));
	const labels = new Map(ordered.map((row, i) => [row.id, `P${i + 1}`]));
	return rows.map(row => ({ ...row, label: labels.get(row.id)! }));
}
