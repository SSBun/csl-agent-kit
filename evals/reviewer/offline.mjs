// Feed only generated cases to the real extension. This entry point never contacts a provider.
import { mkdtempSync, realpathSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { Value } from "typebox/value";
import { createFauxCore, fauxAssistantMessage as answer, fauxToolCall } from "@earendil-works/pi-ai";
import extension from "../../pi/extensions/csl-subagent.ts";
import { cases } from "./cases.mjs";

const root = realpathSync(mkdtempSync(join(tmpdir(), "reviewer-preview-")));
process.env.CSL_AGENT_KIT_HOME = join(root, "settings");
const use = (name, args) => answer([fauxToolCall(name, args)], { stopReason: "toolUse" });
let pages = 0,
	reviewed = 0;
async function stage({ task, files }) {
	const session = randomUUID(),
		cwd = join(root, session);
	mkdirSync(cwd);
	const registry = createFauxCore({}),
		model = registry.getModel();
	registry.getAvailable = () => [model];
	const ctx = {
		cwd,
		model,
		modelRegistry: registry,
		sessionManager: { getSessionId: () => session, getSessionFile: () => undefined },
		tools: [],
		isIdle: () => false,
	};
	const tools = new Map();
	extension({
		registerTool: (t) => tools.set(t.name, t),
		on() {},
		registerCommand() {},
		getSettings: () => ({}),
		getThinkingLevel: () => "off",
	});
	async function invoke(name, args) {
		const tool = tools.get(name);
		assert(Value.Check(tool.parameters, args));
		return (await tool.execute(randomUUID(), args, undefined, undefined, ctx)).details;
	}
	async function run(role, input) {
		const item = await invoke("csl_subagent_spawn", { role, task, input, maxTurns: 24 });
		assert(!item.agentId);
		const result = await invoke("csl_subagent_wait", { runId: item.runId });
		assert.equal(result.status, "completed", result.error);
		return result;
	}
	const names = Object.keys(files);
	registry.setResponses([
		...names.map((file) => use("write", { file, content: files[file] })),
		answer("worker-secret-marker"),
	]);
	const { changeSet } = await run("worker", { permissions: { create: names } });
	const { id, revision, digest } = changeSet;
	assert.deepEqual([...changeSet.paths].sort(), [...names].sort());
	const pending = [...names];
	let body = "";
	function readNext({ messages }) {
		assert(!JSON.stringify(messages).includes("worker-secret-marker"));
		const last = messages.at(-1);
		let next;
		if (last.role === "toolResult") {
			const text = last.content[0].text,
				split = text.indexOf("\n");
			const meta = JSON.parse(text.slice(0, split));
			assert.equal(meta.file, pending[0]);
			assert.equal(meta.status, "created");
			const source = text.slice(split + 1);
			assert(source.startsWith("PROPOSED\n"));
			const chunk = source.slice("PROPOSED\n".length, -1).replace(/^\d+: /gm, "");
			body += chunk + (meta.next && !meta.next.column ? "\n" : "");
			pages++;
			if (meta.next === null) {
				assert.equal(body, files[pending.shift()]);
				body = "";
			} else next = meta.next;
		}
		return pending.length
			? use("read", next ?? { file: pending[0] })
			: answer("Synthetic coverage only");
	}
	registry.setResponses(Array(24).fill(readNext));
	const result = await run("reviewer", { mode: "candidate", ref: { id, revision, digest } });
	assert.equal(pending.length, 0);
	assert.equal(JSON.parse(result.output).feedback, "Synthetic coverage only");
	reviewed++;
}
try {
	const rows = cases();
	for (const { input } of rows) await stage(input);
	assert(pages > rows.reduce((n, r) => n + Object.keys(r.input.files).length, 0));
	console.log({ mode: "synthetic", reviewed, pages });
} finally {
	rmSync(root, { recursive: true, force: true });
}
