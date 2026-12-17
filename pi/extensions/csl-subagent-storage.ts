import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { inventory, retention, type StorageRow } from "../lib/subagent-inventory.ts";

function summary(rows: StorageRow[]) {
	const sum = (key: "agents" | "archived" | "runs" | "bytes") => rows.reduce((n, r) => n + r[key], 0);
	return `${rows.length} files · ${sum("agents")} agents (${sum("archived")} archived) · ${sum("runs")} runs · ${sum("bytes")} bytes`;
}

function describe(row: StorageRow) {
	return `${row.label} · ${row.owner} · ${row.agents} agents (${row.archived} archived) · ${row.runs} runs · ${row.bytes} bytes`;
}

export default function subagentStorage(pi: ExtensionAPI) {
	let generation = 0;
	pi.on("session_shutdown", () => { generation++; });
	pi.registerCommand("subagent-storage", {
		description: "Inspect local storage, set retention with policy <days>, or preview cleanup",
		async handler(args, ctx) {
			if (!ctx.hasUI) return;
			const id = ctx.sessionManager.getSessionId();
			const start = generation;
			const current = () => generation === start && id === ctx.sessionManager.getSessionId();
			const action = args.trim();
			try {
				if (/^policy [0-9]{1,5}$/.test(action)) {
					const days = retention(Number(action.split(" ")[1]));
					return ctx.ui.notify(`Local retention: ${days} days. Cleanup always requires confirmation.`, "info");
				}
				if (action && action !== "cleanup") throw new Error("Use /subagent-storage [policy <days> | cleanup]");
				const { rows, days, candidates, commit } = inventory(id);
				if (!action) {
					const counts = `${rows.filter(r => r.owner === "orphaned").length} orphaned · ${rows.filter(r => r.owner === "unknown").length} unknown`;
					const title = `${summary(rows)} · ${counts} · ${days} days`;
					if (!rows.length) return ctx.ui.notify(title, "info");
					const options = rows.map(describe);
					const choice = await ctx.ui.select(title, options);
					if (!current() || !choice) return;
					const row = rows[options.indexOf(choice)];
					ctx.ui.notify(`${choice}\n${row.eligible ? "Eligible for cleanup" : "Protected"} · ${row.key}`, "info");
					return;
				}
				if (!candidates.length) return ctx.ui.notify(`No eligible archives after ${days} days. Nothing deleted.`, "info");
				const total = summary(candidates);
				for (let index = 0; index < candidates.length; index += 4) {
					const page = candidates.slice(index, index + 4).map(describe).join("\n");
					const next = await ctx.ui.confirm(`Preview ${index / 4 + 1}/${Math.ceil(candidates.length / 4)} · ${days} days`, `${page}\nContinue reviewing? Nothing has been deleted.`);
					if (!next || !current()) return;
				}
				if (!await ctx.ui.confirm("Permanently delete all previewed subagent files?", `${total}\nIncludes archived history and retained results. Pi parent sessions stay intact. Close other Pi writers first.`) || !current()) return;
				const result = commit();
				ctx.ui.notify(`Deleted ${result.deleted} files (${result.bytes} bytes). Skipped ${result.skipped}.`, result.skipped ? "warning" : "info");
			} catch (error) {
				if (current()) ctx.ui.notify(error instanceof Error ? error.message : "Storage operation failed", "error");
			}
		},
	});
}
