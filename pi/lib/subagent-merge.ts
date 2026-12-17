import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { generateUnifiedPatch, type ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { currentFile, verifyDependencies } from "./subagent-apply.ts";
import { digest, type Candidate } from "./subagent-changes.ts";
import { workspaceTools } from "./subagent-workspace.ts";

type Hunk = { start: number; end: number; lines: string[] };
function hunks(a: string[], b: string[]) {
	let left = 0, n = a.length, m = b.length;
	while (left < n && a[left] === b[left]) left++;
	while (n > left && m > left && a[n-1] === b[m-1]) { n--; m--; }
	const width = m-left+1, size = (n-left+1)*width;
	if (size > 4_000_000) throw new Error("Merge too large for automatic alignment");
	const table = new Uint32Array(size);
	const index = (i: number, j: number) => (i-left)*width+j-left;
	for (let i=n-1; i>=left; i--) for (let j=m-1; j>=left; j--) {
		const k = index(i,j);
		table[k] = a[i] === b[j] ? 1+table[k+width+1] : Math.max(table[k+1],table[k+width]);
	}
	const result: Hunk[] = [];
	let i=left, j=left;
	while (i<n || j<m) {
		if (i<n && j<m && a[i] === b[j]) { i++; j++; continue; }
		const start=i, from=j;
		while ((i<n || j<m) && !(i<n && j<m && a[i] === b[j])) {
			const k=index(i,j);
			if (j===m || (i<n && table[k+width]>=table[k+1])) i++; else j++;
		}
		result.push({ start, end:i, lines:b.slice(from,j) });
	}
	return result;
}
export function threeWay(base: string, current: string, proposed: string) {
	if (base === current || current === proposed) return proposed;
	const lines = base.split(/(?<=\n)/);
	const edits = [...hunks(lines,current.split(/(?<=\n)/)), ...hunks(lines,proposed.split(/(?<=\n)/))].sort((a,b)=>a.start-b.start || a.end-b.end);
	let cursor=0, previous: Hunk | undefined, output="";
	for (const edit of edits) {
		if (previous && edit.start===previous.start && edit.end===previous.end && edit.lines.join("")===previous.lines.join("")) continue;
		if (edit.start<cursor || (edit.start===previous?.start && edit.start===edit.end)) throw new Error("Overlapping edits require a decision");
		output+=lines.slice(cursor,edit.start).join("")+edit.lines.join("");
		cursor=edit.end; previous=edit;
	}
	return output+lines.slice(cursor).join("");
}
export async function mergeCandidate(ctx: ExtensionToolContext, source: Candidate, signal: AbortSignal) {
	const root=realpathSync(ctx.cwd), parent=ctx.sessionManager.getSessionId();
	if (source.status!=="submitted") throw new Error("Expected submitted candidate");
	verifyDependencies(root,source);
	const view=await workspaceTools(ctx,source.files.filter(f=>f.base).map(f=>f.file),[],signal,false);
	const dependencies=new Map((source.dependencies??[]).map(d=>[d.file,d.sha256]));
	const files: Candidate["files"]=[];
	for (const f of source.files) {
		const file=f.file;
		if (!f.base) {
			if (currentFile(root,file).sha256) throw new Error(`Create conflict: ${file}`);
			files.push(f); continue;
		}
		const base=await view.baseline(file);
		if (base.mode!==f.base.mode || /[\x00\ufffd]/.test(base.content)) throw new Error(`Unsafe merge: ${file}`);
		dependencies.set(file,base.sha256);
		const content=threeWay(f.base.content,base.content,f.proposed.content);
		if (content!==base.content) files.push({...f,base,proposed:{content,sha256:digest(content)},patch:generateUnifiedPatch(file,base.content,content)});
	}
	signal.throwIfAborted();
	if (realpathSync(ctx.cwd)!==root || ctx.sessionManager.getSessionId()!==parent) throw new Error("Detached merge");
	for (const [file,sha] of dependencies) if (currentFile(root,file).sha256!==sha) throw new Error(`Stale merge: ${file}`);
	for (const f of files) if (currentFile(root,f.file).mode!==f.base?.mode) throw new Error("Merge target changed");
	if (!files.length) throw new Error("Already integrated");
	return { id:randomUUID(), revision:1, files, dependencies:[...dependencies].map(([file,sha256])=>({file,sha256})) };
}
