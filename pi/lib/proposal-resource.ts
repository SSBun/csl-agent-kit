import { execFile } from "node:child_process";
import { closeSync, fstatSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { store } from "./task-store.ts";

type Resource = { kind: string; id: string; label?: string; path?: string; url?: string; taskId?: string; deliverableId?: string; proposalId?: string; version?: number };
export type ResourceAction = { label: string; preview(): string; open(): Promise<void> };
const run = promisify(execFile);
const maxBytes = 256 * 1024;

function localFile(cwd: string, file: string) {
	const root = realpathSync(cwd);
	const target = realpathSync(resolve(root, file));
	const rel = relative(root, target);
	if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error("Outside workspace");
	if (!statSync(target).isFile()) throw new Error("Not a regular file");
	return target;
}
function previewFile(file: string) {
	const fd = openSync(file, "r");
	try {
		const stat = fstatSync(fd);
		if (!stat.isFile()) throw new Error("Not a file");
		const bytes = Buffer.alloc(Math.min(stat.size, maxBytes));
		const data = bytes.subarray(0, readSync(fd, bytes));
		if (data.includes(0)) return `Binary file · ${stat.size} bytes\n\nPress O to open in the default app.`;
		const text = data.toString("utf8").replace(/\r\n?/g, "\n");
		const body = /\.(md|markdown|mdx)$/i.test(file) ? text : text.split("\n").map(line => `    ${line}`).join("\n");
		return (body.trim() ? body : "Empty file") + (stat.size > maxBytes ? "\n\n**Preview truncated at 256 KiB.**" : "");
	} finally { closeSync(fd); }
}
export function resourceAction(cwd: string, raw: Resource | string): ResourceAction {
	const r: Resource = typeof raw === "string" ? (/^https?:\/\//i.test(raw) ? { kind: "url", url: raw, id: raw } : { kind: "file", path: raw, id: raw }) : raw;
	const label = (typeof raw === "string" ? raw : `${r.label ?? r.id} · ${r.path ?? r.url ?? r.proposalId ?? `${r.taskId}/${r.deliverableId}`}`).replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
	function target() {
		const item: Resource | undefined = r.kind === "artifact" ? store(cwd, "show", "task", r.taskId).deliverables?.find((d: Resource) => d.id === r.deliverableId) : r;
		if (item?.url) {
			const url = new URL(item.url);
			if (!/^https?:$/.test(url.protocol)) throw new Error("Unsupported URL");
			return { url: url.href };
		}
		if (item?.proposalId) {
			const p = store(cwd, item.version ? "version" : "show", "proposal", item.proposalId, item.version);
			const name = item.version && store(cwd, "show", "proposal", p.id).version !== item.version ? `revisions/proposal-${item.version}.json` : "proposal.md";
			return { body: p.body as string, path: `.csl-agent-kit/tasks/proposals/${p.id}/${name}` };
		}
		if (!item?.path) throw new Error("Missing resource");
		return { path: item.path };
	}
	return {
		label,
		preview() {
			const t = target();
			if (t.url) return `Link preview\n\n${t.url}\n\nPress O to open in your browser.`;
			return t.body ?? previewFile(localFile(cwd, t.path!));
		},
		async open() {
			const t = target();
			const destination = t.url ?? localFile(cwd, t.path!);
			if (!t.url && ((statSync(destination).mode & 0o111) !== 0 && process.platform !== "win32" || /^(?:\.app|\.exe|\.bat|\.cmd|\.com|\.ps1|\.sh|\.command|\.desktop|\.lnk|\.url|\.js|\.vbs)$/i.test(extname(destination)))) throw new Error("Unsupported executable");
			const command = process.platform === "darwin" ? "/usr/bin/open" : process.platform === "win32" ? "explorer.exe" : "xdg-open";
			await run(command, [destination], { windowsHide: true });
		}
	};
}
