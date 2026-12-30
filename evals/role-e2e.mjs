import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { Type } from "typebox";
import { Value } from "typebox/value";
import { fauxRegistry } from './faux-registry.mjs';
import { fauxAssistantMessage as answer, fauxToolCall } from "@earendil-works/pi-ai";
import { store } from "../pi/lib/task-store.ts";
import subagents from "../pi/extensions/csl-subagent.ts";
import settings from "../pi/extensions/csl-settings.ts";
import { saveReviewSettings } from "../pi/lib/csl-settings.ts";
import { builtins } from "../pi/lib/subagent-registry.ts";

const home = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "csl-roles-")));
const cwd = join(home, "workspace");
fs.mkdirSync(cwd);
process.env.CSL_AGENT_KIT_HOME = join(home, "settings");
const provider = fauxRegistry();
const model = provider.getModel();
const ctx = {
	cwd,
	model,
	modelRegistry: provider,
	tools: [{ name: "read" }],
	isIdle: () => false,
	sessionManager: { getSessionId: () => "isolated", getSessionFile: () => undefined },
	async executeTool(name, args) {
		assert.equal(name, "read");
		return { result: { content: [{ type: "text", text: fs.readFileSync(args.path, "utf8") }] } };
	},
};
const tools = new Map(),
	pi = {
		registerTool(t) {
			tools.set(t.name, t);
		},
		on() {},
		registerCommand() {},
		getThinkingLevel: () => "off",
		getSettings: () => ({}),
	};
const extra = {
	id: "audience",
	description: "Explain a subject",
	profile: "analysis",
	capability: "attachments",
	resumable: true,
	inputSchema: Type.Object({ level: Type.Integer() }, { additionalProperties: false }),
	plan({ task, input }) {
		return {
			async prepare() {
				return { prompt: "Explain only.", input: { task, level: input.level }, tools: [] };
			},
		};
	},
};
builtins.register(extra);
assert.throws(() => builtins.register(extra), /duplicate/);
subagents(pi);
settings(pi);
async function invoke(name, args) {
	const tool = tools.get(name);
	assert(Value.Check(tool.parameters, args), `Schema ${name}: ${JSON.stringify(args)}`);
	return (await tool.execute("id", args, undefined, undefined, ctx)).details;
}
const submit = (args) => invoke("csl_subagent_spawn", { task: "Inspect the supplied example.", ...args });
const wait = (run) => invoke("csl_subagent_wait", { runId: run.runId });
const use = (name, args) => answer([fauxToolCall(name, args)], { stopReason: "toolUse" });
try {
	const alternate = { ...model, id: "review-only", reasoning: true };
	const check = () =>
		builtins.resolve(
			{
				task: "inspect",
				role: "reviewer",
				input: { mode: "task", taskId: "demo", snapshot: "test" },
				files: ["sample"],
			},
			ctx,
			"off",
		);
	const queued = check();
	saveReviewSettings({ model: `${model.provider}/${alternate.id}`, thinking: "low" });
	assert.throws(check, /unavailable/);
	provider.getAvailable = () => [model, alternate];
	assert.equal(check().model, alternate);
	assert.equal(check().thinking, "low");
	assert.throws(() => queued.revalidate(), /configuration changed/);
	saveReviewSettings({});
	console.log("review overrides, unavailable model and queue drift OK");
	for (const field of ["review", "candidate", "permissions", "model"]) {
		assert.throws(() => builtins.resolve({ task: "inspect", [field]: {} }, ctx, "off"), /Unexpected spawn fields/);
	}
	provider.setResponses([
		(c) => {
			assert.match(JSON.stringify(c.messages), /Explain only/);
			return answer("simple");
		},
	]);
	const extraRun = await submit({ role: "audience", input: { level: 1 } });
	assert.equal((await wait(extraRun)).output, "simple");
	assert(extraRun.agentId);
	provider.setResponses([answer("again")]);
	assert.equal(
		(await wait(await invoke("csl_subagent_send_message", { agentId: extraRun.agentId, message: "More" }))).output,
		"again",
	);
	console.log("registered role, schema, continuation OK");
	const file = "sample";
	fs.writeFileSync(join(cwd, file), "old");
	for (const args of [{}, { role: "analysis" }, { role: "explorer", files: [file] }]) {
		provider.setResponses([answer("ok")]);
		assert.equal((await wait(await submit(args))).output, "ok");
	}
	provider.setResponses([
		use("edit", { file, revision: 0, oldText: "old", newText: "new" }),
		answer("private worker history"),
	]);
	const worker = await wait(await submit({ role: "worker", input: { permissions: { edit: [file] } } }));
	assert.equal(worker.status, "completed");
	const { id, revision, digest } = worker.changeSet,
		ref = { id, revision, digest };
	assert.equal(fs.readFileSync(join(cwd, file), "utf8"), "old");
	{
		const input = { mode: "candidate", ref };
		provider.setResponses([
			(c) => {
				const text = JSON.stringify(c.messages);
				assert.doesNotMatch(text, /private worker history|notify_parent/);
				assert.match(text, /read/);
				return use("read", { file });
			},
			answer("checked"),
		]);
		const run = await submit({ role: "reviewer", input });
		assert(!run.agentId);
		const result = await wait(run);
		assert.equal(result.status, "completed", result.error);
		assert.equal(JSON.parse(result.output).feedback, "checked");
	}
	console.log("analysis, explorer, private Worker and candidate review OK");
	const input = { mode: "candidate", ref };
	provider.setResponses([
		use("read", { file }),
		(c) => {
			assert.match(JSON.stringify(c.messages.at(-1)), /DIFF.*-old.*\+new.*PROPOSED.*1: new/);
			return answer("checked overlay");
		},
	]);
	const overlay = await wait(await submit({ role: "reviewer", input, files: [file] }));
	assert.equal(overlay.status, "completed", overlay.error);
	assert.equal(fs.readFileSync(join(cwd, file), "utf8"), "old");
	for (const args of [
		{ role: "reviewer", input, permissions: { edit: [file] } },
		{ role: "reviewer", input, files: ["../outside"] },
		{ role: "reviewer", input: { ...input, model: "bad" } },
		{ role: "explorer", files: [file], input },
		{ role: "worker", input: { permissions: { edit: [file] } }, directories: ["."] },
	])
		await assert.rejects(submit(args));
	provider.setResponses([use("search", { query: "new" }), answer("unchecked")]);
	const partial = await wait(await submit({ role: "reviewer", input, files: [file] }));
	assert.equal(partial.status, "failed");
	assert.match(partial.error, /No candidate material read/i);
	console.log("rejected mixed inputs, wrong model, excess grants and unchecked candidate OK");
	store(cwd, "init");
	const taskId = "demo";
	const mutate = (action, payload) => store(cwd, action, "task", taskId, payload);
	mutate("create", { title: "Demo", steps: [], atomicReason: "Inspect the sample", targets: [{ id: "t", description: "Inspect sample" }] });
	mutate("start", { expected: 1 });
	mutate("result", { expected: 2, targetId: "t", evidence: "local sample" });
	mutate("assess", { expected: 3, files: [file], required: true, reason: "integration" });
	const context = () => store(cwd, "context", "task", taskId);
	const snapshot = context().review.snapshot;
	const report = {
		outcome: "no blocking findings",
		findings: [],
		risks: [],
		previous: [],
		evidence: [{ requirement: "Inspect sample", location: `${file}:1`, observed: "Read sample" }],
		authorEvidence: "none",
		limits: "sample only",
	};
	provider.setResponses([
		(c) => {
			assert.match(JSON.stringify(c.messages), /workspace read tool directly/);
			return use("read", { file });
		},
		answer(JSON.stringify(report)),
	]);
	const request = {
		role: "reviewer",
		files: [file],
		input: { mode: "task", taskId, snapshot },
	};
	fs.appendFileSync(join(cwd, file), "before read");
	const run = await submit(request);
	assert(!run.agentId);
	const result = await wait(run);
	assert.equal(result.status, "completed", result.error);
	assert.equal(context().review.feedback.model, `${model.provider}/${model.id}:off`);
	assert.equal(context().review.feedback.runId, run.runId);
	assert.equal(context().status, "in_review");
	fs.appendFileSync(join(cwd, file), "after feedback");
	mutate("report", { expected: context().version, runId: run.runId, evidence: "Verified sample feedback" });
	assert.equal(context().review.status, "reviewed");
	assert.equal((await invoke("csl_subagent_reconcile", { runId: run.runId })).checked, true);
	assert.equal((await wait(run)).status, "completed");
	fs.appendFileSync(join(cwd, file), "changed");
	assert.equal((await wait(run)).status, "completed");
	mutate("complete", { expected: context().version });
	assert.equal(context().status, "completed");
	console.log("task review survives file edits and requires owner disposition OK");
} finally {
	fs.rmSync(home, { recursive: true, force: true });
}
