import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

function sandbox(t) {
	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "role-check-")));
	const home = join(cwd, "home");
	const prior = process.env.CSL_AGENT_KIT_HOME;
	process.env.CSL_AGENT_KIT_HOME = home;
	t.after(() => {
		if (prior) process.env.CSL_AGENT_KIT_HOME = prior;
		else delete process.env.CSL_AGENT_KIT_HOME;
		rmSync(cwd, { recursive: true, force: true });
	});
	return { cwd, home };
}

test("Role: API, user and trusted project definitions share resolution", async (t) => {
	const { cwd, home } = sandbox(t);
	const { AgentRegistry, builtins } = await import("../pi/lib/subagent-registry.ts");
	const registry = new AgentRegistry().register(builtins.get("analysis"));
	const def = (name) => `---\nname: ${name}\nextends: analysis\ndescription: Independent analysis\n---\nCheck inputs.`;
	registry.registerDefinition("api-role", def("api-role"));
	assert.throws(() => registry.registerDefinition("api-role", def("api-role")), /Duplicate/);
	for (const [dir, name] of [
		[home, "local"],
		[join(cwd, ".csl-agent-kit"), "project"],
	]) {
		mkdirSync(join(dir, "agents"), { recursive: true });
		writeFileSync(join(dir, "agents", name + ".md"), def(name));
	}
	assert.match(registry.catalog(cwd).issues[0].error, /not trusted/);
	const digest = createHash("sha256")
		.update(JSON.stringify([cwd, "project", def("project")]))
		.digest("hex");
	mkdirSync(join(home, "trusted-agents"));
	writeFileSync(join(home, "trusted-agents", digest), digest);
	assert.deepEqual(
		registry
			.catalog(cwd)
			.available.map((r) => r.source)
			.sort(),
		["api", "builtin", "project", "user"],
	);
	for (const role of ["local", "project", "api-role"])
		assert.equal(registry.resolve({ role, task: "inspect" }, { cwd }, "off").role.id, role);
	writeFileSync(join(cwd, ".csl-agent-kit/agents/project.md"), def("project") + " changed");
	assert.throws(() => registry.resolve({ role: "project", task: "inspect" }, { cwd }, "off"), /not trusted/);
});

test("Session: preserve lineage and isolate pending continuations", async () => {
	const { Conversations } = await import("../pi/lib/subagent-conversation.ts");
	const sessions = new Conversations(),
		s = { id: "a" },
		next = { runId: "2", active: true };
	sessions.bind(s, { runId: "1" });
	sessions.bind(s, next);
	assert.equal(next.resumedFrom, "1");
	assert.deepEqual(sessions.pending("a", [next, { agentId: "b", active: true }]), [next]);
	assert.throws(() => sessions.check("a", { taskId: "b" }), /mismatch/);
});

test("Executor: one terminal transition, dispose driver and cancel deadline", async () => {
	const { Run } = await import("../pi/lib/subagent-executor.ts");
	let finished = 0,
		disposed = 0;
	const run = new Run("analysis", "mock", (r) => {
		if (!r.active) finished++;
	});
	run.begin(5000);
	const agent = {
		subscribe: () => () => {},
		waitForIdle: async () => {},
		hasQueuedMessages: () => false,
		state: { messages: [{ role: "assistant", stopReason: "stop", content: [{ type: "text", text: "ok" }] }] },
	};
	await run.execute(agent, "prompt", 3, 100, undefined, { prompt: async () => {}, dispose: () => disposed++ });
	run.stop("cancelled");
	run.finish("failed");
	assert.deepEqual([run.status, run.output, finished, disposed], ["completed", "ok", 1, 1]);
	const slow = new Run("analysis", "mock", () => {});
	slow.begin(1000);
	slow.stop("cancelled");
	slow.finish("completed", undefined, "late");
	assert.deepEqual([slow.status, slow.output], ["cancelled", undefined]);
});

test("Permission: disallow duplicate or elevated tools", async () => {
	const { enforceTools } = await import("../pi/lib/subagent-permission.ts");
	enforceTools("explore", [{ name: "read" }]);
	assert.throws(() => enforceTools("explore", [{ name: "write" }]));
	assert.throws(() => enforceTools("explore", [{ name: "read" }, { name: "read" }]));
});

test("Messenger: only matching receipts settle delivery, muted runs stay silent", async (t) => {
	const { Messenger } = await import("../pi/lib/subagent-messenger.ts");
	const sent = [],
		runs = [{ delivery: "pending" }, { delivery: "pending", muted: true }];
	const m = new Messenger({
		runs: () => runs,
		idle: () => true,
		send: (id, items) => sent.push({ id, items }),
		save() {},
		result: (r) => r,
		wake() {},
	});
	t.after(() => m.close());
	m.scheduleDelivery();
	m.scheduleDelivery();
	await t.waitFor(() => assert.equal(sent.length, 1));
	assert.equal(sent[0].items.length, 1);
	m.receipt("wrong");
	assert.equal(runs[0].delivery, "sending");
	m.receipt(sent[0].id);
	assert.deepEqual(
		runs.map((r) => r.delivery),
		["delivered", "pending"],
	);
});

test("Store: reopen original session without leaking to other parents", async (t) => {
	const { cwd } = sandbox(t);
	const { sessionStore } = await import("../pi/lib/subagent-store.ts");
	const open = (id) =>
		sessionStore({ cwd, sessionManager: { getSessionId: () => id, getSessionFile: () => join(cwd, id + ".jsonl") } });
	const a = open("a");
	a.save({ runs: [{ runId: "one" }] });
	a.close();
	const b = open("b");
	assert.equal(b.load(), undefined);
	b.close();
	const restored = open("a");
	assert.equal(restored.load().runs[0].runId, "one");
	restored.close();
});
