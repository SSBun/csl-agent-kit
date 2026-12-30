import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { settingsPath } from "./csl-settings.ts";
import { parseRole, type RoleDefinition } from "./subagent-definitions.ts";
export { agentTypes, type AgentType } from "./subagent-definitions.ts";

export type Preset = RoleDefinition & { source: "user" | "project" | "api"; digest: string };
const id = /^[a-z][a-z0-9-]{0,63}$/;

function readRegular(path: string) {
	if (realpathSync(path) !== path || !lstatSync(path).isFile()) throw new Error("Expected a regular role file without links");
	const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
	try {
		const stat = fstatSync(fd);
		if (!stat.isFile() || stat.nlink !== 1 || stat.size > 32768) throw new Error("Role file must be private to one path and at most 32 KiB");
		return readFileSync(fd, "utf8");
	} finally { closeSync(fd); }
}

// Resolve on demand so a changed project definition never inherits earlier trust.
export function presets(cwd: string, reserved: Set<string>, only?: string) {
	const root = realpathSync(cwd);
	let home = resolve(dirname(settingsPath()));
	try { home = realpathSync(home); } catch { /* No user configuration yet. */ }
	const roles = new Map<string, Preset>();
	const issues: { name: string; source: string; error: string; digest?: string }[] = [];
	for (const source of ["user", "project"] as const) {
		const dir = source === "user" ? join(home, "agents") : join(root, ".csl-agent-kit", "agents");
		if (source === "project" && dir === join(home, "agents")) continue;
		let files: string[];
		try {
			if (realpathSync(dir) !== dir) throw new Error("Linked role directory");
			files = only ? [`${only}.md`] : readdirSync(dir).filter(f => f.endsWith(".md")).sort();
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "ENOENT") issues.push({ name: "*", source, error: "Unavailable role directory" });
			continue;
		}
		for (const file of files) {
			const name = file.slice(0, -3);
			if (!id.test(name)) continue;
			try {
				const text = readRegular(join(dir, file));
				if (reserved.has(name) || roles.has(name)) throw new Error("Role name already reserved");
				if (source === "user") reserved.add(name);
				const digest = createHash("sha256").update(JSON.stringify([root, name, text])).digest("hex");
				if (source === "project") {
					let trusted = false;
					try { trusted = readRegular(join(home, "trusted-agents", digest)).trim() === digest; } catch { /* Closed by default. */ }
					if (!trusted) { issues.push({ name, source, digest, error: "Project role not trusted" }); continue; }
				}
				roles.set(name, { ...parseRole(name, source, text), source, digest });
			} catch (e) {
				if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
				issues.push({ name, source, error: (e as NodeJS.ErrnoException).code ? "Cannot read role" : (e as Error).message });
			}
		}
	}
	return { roles, issues };
}
