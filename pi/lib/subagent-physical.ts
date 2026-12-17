import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { currentFile, verifyDependencies } from "./subagent-apply.ts";
import type { Candidate } from "./subagent-changes.ts";
import { workspaceTools } from "./subagent-workspace.ts";

function execute(program: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) {
	execFileSync(program, args, { cwd, env, timeout: 30000, stdio: "ignore", shell: false });
}

// A sparse physical view for trusted local repositories. Git metadata remains shared.
export async function physicalCheck(ctx: ExtensionToolContext, get: () => Candidate, include: string[],
	check: string | undefined, signal: AbortSignal, run = execute) {
	if (!ctx.hasUI || process.platform === "win32") throw new Error("Interactive POSIX session required");
	const root = realpathSync(ctx.cwd), parent = ctx.sessionManager.getSessionId(), item = get();
	const selected = new Map(item.files.map(f => [f.file, f]));
	const files = [...new Set([...selected.keys(), ...include])];
	for (const file of files) {
		if (!/^[a-zA-Z0-9_@+./ -]+$/.test(file) || file.split("/").some(p => !p || p.startsWith(".") || /[. ]$/.test(p)) ||
			/(secret|credential|password|token|private[-_]?key|id_rsa|id_ed25519|\.pem$|\.key$|\.p12$|\.pfx$)/i.test(file)) throw new Error("Sensitive or unsafe physical path");
	}
	if (check !== undefined && (!files.includes(check) || !/\.[cm]?js$/.test(check))) throw new Error("Only selected JavaScript syntax checks are supported");
	function guard() {
		signal.throwIfAborted();
		if (ctx.sessionManager.getSessionId() !== parent || root !== realpathSync(ctx.cwd) || get().status !== "submitted" || get().digest !== item.digest) throw new Error("Detached physical check");
		verifyDependencies(root, item);
		for (const f of item.files) {
			const now = currentFile(root, f.file);
			if (now.sha256 !== f.base?.sha256 || now.mode !== f.base?.mode) throw new Error("Candidate changed");
		}
	}
	guard();
	const prompt = `${root}\nCandidate ${item.digest}\nOnly these files will be materialized, with proposals taking precedence over local changes:\n${files.join("\n")}\nShared Git metadata. Retained until manual cleanup.`;
	if (!await ctx.ui.confirm("Create a detached Git worktree without checkout?", prompt)) throw new Error("Worktree creation denied");
	guard();
	if (check && !await ctx.ui.confirm("Authorize one syntax check?", `node --check ./${check}`)) throw new Error("Command denied");
	guard();
	const reads = files.filter(file => !selected.has(file) || selected.get(file)?.base);
	const access = await workspaceTools(ctx, reads, [], signal, false);
	const copies = new Map<string, Awaited<ReturnType<typeof access.baseline>>>();
	for (const file of reads) copies.set(file, await access.baseline(file));
	guard();
	for (const [file, base] of copies) if (currentFile(root, file).sha256 !== base.sha256) throw new Error("Selected file changed");
	const home = mkdtempSync(join(realpathSync(tmpdir()), "csl-physical-")), path = join(home,"tree");
	const env = { HOME: home, TMPDIR: home, PATH: "/usr/bin:/bin", GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };
	try {
		run("/usr/bin/git", ["-c","core.hooksPath=/dev/null","-c","core.fsmonitor=false","worktree","add","--detach","--no-checkout",path,"HEAD"], root, env);
		if (realpathSync(path) !== path) throw new Error("Unsafe physical root");
		for (const file of files) {
			guard();
			const target = join(path,file);
			let part = path;
			for (const segment of file.split("/").slice(0,-1)) {
				part = join(part, segment);
				if (!lstatSync(part,{throwIfNoEntry:false})) mkdirSync(part,{mode:0o700});
				if (!lstatSync(part).isDirectory()) throw new Error("Unsafe destination");
			}
			if (realpathSync(dirname(target)) !== dirname(target)) throw new Error("Unsafe destination");
			writeFileSync(target, selected.get(file)?.proposed.content ?? copies.get(file)!.content, {flag:"wx",mode:0o600});
		}
		guard();
		if (check) run(process.execPath,["--check",`./${check}`],path,env);
		return { path, files, checked: check, digest: item.digest };
	} catch { throw new Error(`Physical preparation or check failed. Inspect retained directory: ${home}`); }
}
