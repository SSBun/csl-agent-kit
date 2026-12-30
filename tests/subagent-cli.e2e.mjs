import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("Pi CLI: Main Agent delegates without Task or Guard extensions", async (t) => {
	const cwd = mkdtempSync(join(tmpdir(), "pi-subagent-cli-"));
	const events = [],
		errors = [];
	let stage = 0;
	const server = createServer(async (req, res) => {
		try {
			let body = "";
			for await (const chunk of req) body += chunk;
			const { messages } = JSON.parse(body);
			const parent = messages.some((m) => m.role === "user" && JSON.stringify(m.content).includes("CLI-PARENT"));
			let delta = { role: "assistant", content: "independent-proof" };
			if (parent) {
				const last = messages.at(-1);
				const call = (name, args) => ({
					role: "assistant",
					tool_calls: [
						{
							index: 0,
							id: `call_${stage}`,
							type: "function",
							function: { name: `csl_subagent_${name}`, arguments: JSON.stringify(args) },
						},
					],
				});
				if (stage === 0) delta = call("spawn", { role: "analysis", task: "CLI-CHILD" });
				else if (stage === 1) {
					const content = typeof last.content === "string" ? last.content : last.content[0].text;
					const run = JSON.parse(content);
					assert.ok(run.runId);
					assert.equal(run.taskId, undefined);
					delta = call("wait", { runId: run.runId });
				} else {
					assert.match(JSON.stringify(last), /independent-proof/);
					delta.content = "CLI-COLLECTED";
				}
				events.push(["spawn", "wait", "collected"][stage++]);
			} else {
				assert.match(body, /CLI-CHILD/);
				assert.doesNotMatch(body, /CLI-PARENT/);
				events.push("child");
			}
			res.writeHead(200, { "Content-Type": "text/event-stream" });
			for (const [part, finish_reason] of [
				[delta, null],
				[{}, delta.tool_calls ? "tool_calls" : "stop"],
			]) {
				res.write(
					`data: ${JSON.stringify({ id: "fixture", object: "chat.completion.chunk", created: 1, model: "fixture", choices: [{ index: 0, delta: part, finish_reason }] })}\n\n`,
				);
			}
			res.end("data: [DONE]\n\n");
		} catch (e) {
			errors.push(e.message);
			res.writeHead(400);
			res.end();
		}
	});
	t.after(() => {
		server.closeAllConnections();
		server.close();
		rmSync(cwd, { recursive: true, force: true });
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const fixture = {
		baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
		api: "openai-completions",
		apiKey: "local",
		models: [{ id: "fixture", name: "Fixture", contextWindow: 65536, maxTokens: 4096 }],
	};
	writeFileSync(join(cwd, "models.json"), JSON.stringify({ providers: { fixture } }));
	writeFileSync(join(cwd, "settings.json"), JSON.stringify({ retry: { enabled: false }, compaction: { enabled: false } }));
	const cli = fileURLToPath(new URL("cli.js", import.meta.resolve("@earendil-works/pi-coding-agent")));
	const extension = fileURLToPath(new URL("../pi/extensions/csl-subagent.ts", import.meta.url));
	const child = spawn(
		process.execPath,
		[
			cli,
			"-ne",
			"-ns",
			"-nc",
			"-np",
			"--no-themes",
			"--provider",
			"fixture",
			"--model",
			"fixture",
			"--thinking",
			"off",
			"-e",
			extension,
			"-p",
			"CLI-PARENT delegate once",
		],
		{
			cwd,
			env: {
				PATH: process.env.PATH,
				HOME: cwd,
				PI_CODING_AGENT_DIR: cwd,
				CSL_AGENT_KIT_HOME: join(cwd, "kit"),
				PI_SKIP_VERSION_CHECK: "1",
				PI_OFFLINE: "1",
				CSL_MEMORY_ENABLED: "0",
			},
			timeout: 25000,
			killSignal: "SIGKILL",
		},
	);
	child.stdin.end();
	let out = "",
		err = "";
	child.stdout.on("data", (b) => (out += b));
	child.stderr.on("data", (b) => (err += b));
	const code = await new Promise((resolve, reject) => {
		child.on("error", reject);
		child.on("close", resolve);
	});
	assert.deepEqual(errors, []);
	assert.equal(code, 0, err + out);
	assert.match(out, /CLI-COLLECTED/);
	assert.deepEqual(
		events.filter((e) => e !== "child"),
		["spawn", "wait", "collected"],
	);
	assert.equal(events.filter((e) => e === "child").length, 1);
	assert.ok(!existsSync(join(cwd, ".csl-agent-kit/tasks")));
	t.diagnostic(events.join(" -> "));
});
