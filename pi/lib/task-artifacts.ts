import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { resourceAction, type ResourceAction } from "./proposal-resource.ts";

// Include migrated directories even when no structured task record exists.
export function projectArtifacts(cwd: string, tasks: { id: string; title: string }[], query: string): ResourceAction[] {
	const root = join(realpathSync(cwd), ".csl-agent-kit/tasks/tasks");
	let ids: string[];
	try {
		if (realpathSync(root) !== root) throw new Error("Invalid task directory");
		ids = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw error;
	}
	const titles = new Map(tasks.map(task => [task.id, task.title]));
	const terms = query.trim().toLowerCase().split(/\s+/);
	return ids.flatMap(id => taskArtifacts(cwd, id).flatMap(action => {
		const title = titles.get(id);
		const label = [action.label, id, title !== id && title].filter(Boolean).join(" · ").replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
		return terms.every(term => label.toLowerCase().includes(term)) ? [{ ...action, label }] : [];
	}));
}

// Listing task details must never open document contents or create storage.
export function taskArtifacts(cwd: string, id: string, labels: { path?: string; label?: string }[] = []): (ResourceAction & { reference: string })[] {
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return [];
	const relative = `.csl-agent-kit/tasks/tasks/${id}/artifacts`;
	let dir: string, names: string[];
	try {
		dir = join(realpathSync(cwd), relative);
		if (realpathSync(dir) !== dir) return [];
		names = readdirSync(dir).filter(n => !n.startsWith(".") && /\.md$/i.test(n)).sort();
	} catch { return []; }
	const documents: (ResourceAction & { reference: string })[] = [];
	for (const name of names) {
		const file = join(dir, name);
		function check() {
			if (realpathSync(file) !== file || !lstatSync(file).isFile()) throw new Error("Invalid task document");
		}
		try { check(); } catch { continue; }
		const path = `${relative}/${name}`;
		const title = labels.find(d => d.path === path)?.label;
		const action = resourceAction(cwd, path);
		documents.push({
			reference: path,
			label: (title ? `${title} · ${name}` : name).replace(/[\x00-\x1f\x7f-\x9f]/g, " "),
			preview() { check(); return action.preview(); },
			async open() { check(); await action.open(); },
		});
	}
	return documents;
}
