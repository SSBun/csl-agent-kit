import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import { fauxProvider, fauxAssistantMessage as answer, fauxToolCall } from "@earendil-works/pi-ai";
import subagents from "../pi/extensions/csl-subagent.ts";

test(
	"Pi Main Agent without Task: catalog, fan-out, group wait, reopen, follow-up, close and cancel",
	{ timeout: 20000 },
	async (t) => {
		const cwd = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "pi-main-")));
		const agentDir = join(cwd, "pi"),
			home = join(cwd, "home");
		const prior = process.env.CSL_AGENT_KIT_HOME;
		process.env.CSL_AGENT_KIT_HOME = home;
		t.after(() => {
			if (prior) process.env.CSL_AGENT_KIT_HOME = prior;
			else delete process.env.CSL_AGENT_KIT_HOME;
			fs.rmSync(cwd, { recursive: true, force: true });
		});
		fs.mkdirSync(join(home, "agents"), { recursive: true });
		fs.writeFileSync(
			join(home, "agents", "reader.md"),
			"---\nname: reader\nextends: analysis\ndescription: Analyze text\n---\nROLE-MARKER",
		);
		fs.writeFileSync(join(home,'agents','audit.md'),'---\nname: audit\ndescription: Inspect a file\npermissions:\n  tools:\n    read: allow\n    write: allow\n---\nCheck the supplied file.');
		fs.writeFileSync(join(home,'settings.json'),JSON.stringify({subagent:{agent:{environments:{audit:{tools:{read:{'$WORKSPACE/proof':'allow'}}}}}}}));
		fs.writeFileSync(join(cwd,'proof'),'scoped-proof');
		const provider = fauxProvider(),
			errors = [],
			calls = [],
			children = [];
		const modelRuntime = await ModelRuntime.create({
			authPath: join(cwd, "auth.json"),
			modelsPath: null,
			allowModelNetwork: false,
			refreshOnCreate: false,
		});
		modelRuntime.registerNativeProvider(provider.provider);
		await modelRuntime.setRuntimeApiKey("faux", "local-only");
		const open = async (sessionManager) => {
			const resourceLoader = new DefaultResourceLoader({
				cwd,
				agentDir,
				noContextFiles: true,
				noSkills: true,
				noPromptTemplates: true,
				noExtensions: true,
				extensionFactories: [subagents],
			});
			await resourceLoader.reload();
			const { session } = await createAgentSession({
				cwd,
				agentDir,
				resourceLoader,
				sessionManager,
				modelRuntime,
				model: provider.getModel(),
			});
			await session.bindExtensions({ onError: (e) => errors.push(e) });
			return session;
		};
		const parent = SessionManager.create(cwd, join(cwd, "sessions"));
		let session = await open(parent);
		const shutdown = async () => {
			await session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" });
			session.dispose();
		};
		t.after(shutdown);
		assert.ok(session.getActiveToolNames().includes("csl_subagent_spawn"));
		assert.ok(!session.getActiveToolNames().includes("task_focus"));
		const call = (name, args) => answer([fauxToolCall("csl_subagent_" + name, args)], { stopReason: "toolUse" });
		const jobs = [];
		let stage = 0,
			release;
		const gate = new Promise((r) => (release = r));
		async function respond(ctx) {
			if (!JSON.stringify(ctx.messages.find((m) => m.role === "user")).includes("PRIVATE-PARENT")) {
				const text = JSON.stringify(ctx);
				children.push(text);
				if(text.includes('audit-job')){
					const last=ctx.messages.at(-1);
					if(last.role!=='toolResult')return answer([fauxToolCall('write',{path:'proof',content:'bad'})],{stopReason:'toolUse'});
					if(last.toolName==='write'&&last.isError)return answer([fauxToolCall('read',{path:'proof'})],{stopReason:'toolUse'});
					return answer(last.content[0].text);
				}
				if (text.includes("slow-job")) await new Promise((r) => setTimeout(r, 300));
				if (children.length === 2) release();
				await gate;
				return answer(text.includes("continue-alpha") ? "resumed" : text.includes("alpha-job") ? "alpha-proof" : "beta-proof");
			}
			const last = ctx.messages.at(-1);
			if (last.role === "toolResult") {
				if (last.isError) {
					errors.push(last.content);
					release();
					return answer("failed");
				}
				const data = JSON.parse(last.content[0].text);
				calls.push([last.toolName, data]);
				if (last.toolName === "csl_subagent_spawn" || last.toolName === "csl_subagent_send_message") jobs.push(data);
			}
			switch (stage++) {
				case 0:
					return call("roles", {});
				case 1:
					return call("spawn", { role: "analysis", task: "alpha-job" });
				case 2:
					return call("spawn", { role: "reader", task: "beta-job" });
				case 3:
					return call("wait", { runIds: jobs.map((j) => j.runId) });
				case 4:
					return answer("collected");
				case 5:
					return call("send_message", { agentId: jobs[0].agentId, message: "continue-alpha" });
				case 6:
					return call("wait", { runId: jobs[2].runId });
				case 7:
					return call("close", { agentId: jobs[0].agentId });
				case 8:
					return call("sessions", {});
				case 9:
					return call("spawn", { role: "analysis", task: "slow-job" });
				case 10:
					return call("cancel", { runId: jobs[3].runId });
				case 11:
					return call("wait", { runId: jobs[3].runId });
				case 12: return call('spawn',{role:'audit',task:'audit-job'});
				case 13: return call('wait',{runId:jobs[4].runId});
				default:
					return answer("done");
			}
		}
		provider.setResponses(Array(24).fill(respond));
		await session.prompt("PRIVATE-PARENT: delegate two independent analyses and collect both.");
		assert.deepEqual(errors, []);
		assert.equal(calls.length, 4);
		await shutdown();
		session = await open(SessionManager.open(parent.getSessionFile()));
		await session.prompt("PRIVATE-PARENT: continue alpha after reopening.");
		assert.deepEqual(errors, []);
		assert.equal(calls.length, 13);
		assert.equal(calls[12][1].output,'scoped-proof');
		assert.equal(fs.readFileSync(join(cwd,'proof'),'utf8'),'scoped-proof');
		assert.equal(calls[10][1].status, "cancelled");
		assert.equal(calls[10][1].output, undefined);
		assert.ok(calls[0][1].available.some((r) => r.name === "reader"));
		assert.deepEqual(calls[3][1].results.map((r) => r.output).sort(), ["alpha-proof", "beta-proof"]);
		assert.equal(calls[5][1].output, "resumed");
		assert.deepEqual(calls[7][1], []);
		assert.equal(jobs[0].agentId, jobs[2].agentId);
		assert.equal(jobs[2].resumedFrom, jobs[0].runId);
		assert.ok(jobs.every((j) => !j.taskId));
		assert.ok(children.length >= 3);
		assert.ok(children.every((c) => !c.includes("PRIVATE-PARENT")));
		assert.match(
			children.find((c) => c.includes("beta-job")),
			/ROLE-MARKER/,
		);
		assert.match(children[2], /alpha-proof/);
		assert.doesNotMatch(children[2], /beta-proof/);
		assert.ok(!fs.existsSync(join(cwd, ".csl-agent-kit", "tasks")));
		t.diagnostic(calls.map(([name]) => name).join(" -> "));
	},
);
