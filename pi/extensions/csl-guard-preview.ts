import { getSelectListTheme, type ExtensionAPI, type KeybindingsManager, type Theme } from "@earendil-works/pi-coding-agent";
import { Editor, matchesKey, parseColor, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";
import type { GuardMessage } from "../lib/guard-messages.ts";
import { GuardOverlay, guardOverlayOptions, type GuardOverlayContent } from "../lib/guard-overlay.ts";
import { createPreviewMessages } from "../lib/guard-preview-messages.ts";
import { guardBadge, guardProgress, statusLine } from "../lib/guard-presentation.ts";
import type { GuardStatus } from "../lib/guard-state.ts";

const releaseGoal = "Ship CSV export with verified output.";
const reportGoal = "Publish the daily reconciliation report.";
const releaseCriteria = ["Export includes the agreed columns", "Sample output verifies field escaping"];
const reportCriteria = ["Report published", "Totals match the source records"];
const previewKey = "csl-guard-preview";

type Frame = {
	status: GuardStatus;
	now: string;
	next: string;
	events: string[];
	batch?: string;
	verified?: number;
	label?: string;
	retrySeconds?: number;
	invalidated?: boolean;
	wake?: string;
	reply?: string;
	idle?: "ready" | "paused" | "stopped";
};

type Scenario = {
	name: string;
	goal?: string;
	criteria?: string[];
	frames: Frame[];
	sample?: number;
};

const release = { name: "Release Guard", goal: releaseGoal, criteria: releaseCriteria };
const targetStopped: Frame = {
	status: "monitoring",
	now: "The main agent stopped. Guard received the result.",
	next: "Review the result and evidence.",
	events: ["Main agent stopped. Result recorded."],
};
const reviewing: Frame = {
	label: "Reviewing",
	status: "monitoring",
	now: "Guard is reviewing the result and evidence.",
	next: "Decide whether to continue, finish, or report a blocker.",
	events: ["Guard started reviewing the evidence."],
};
const working: Frame = {
	verified: 1,
	status: "monitoring",
	now: "The main agent is verifying the CSV output.",
	next: "Review the result when the main agent stops.",
	events: ["Main agent received the verification instruction."],
	reply: "CSV export is implemented. I asked the main agent to verify field escaping and attach the sample output.",
};
const scenarios = {
	working: { ...release, sample: 2, frames: [targetStopped, reviewing, working] },
	reviewing: { ...release, frames: [targetStopped, {
		...reviewing,
		now: "Guard is reviewing the main agent’s error.",
		events: ["Guard started reviewing the evidence.", "Review in progress. Inspecting the export fixture error."],
	}], sample: 1 },
	retry: { ...release, frames: [{
		status: "monitoring", label: "Retrying", retrySeconds: 120, verified: 1,
		now: "Sample storage is temporarily offline.", next: "Recheck storage access.",
		events: ["Verified the export columns.", "Storage unavailable · 3 checks · last delay 60s", "Automatic retry scheduled in 120s."],
	}] },
	invalidated: { ...release, frames: [{
		status: "monitoring", label: "Reviewing", verified: 1, invalidated: true,
		now: "The export changed after the sample was checked.", next: "Verify escaping against a fresh sample.",
		events: ["Verified both export checks.", "Export changed · previous escaping evidence invalidated."],
	}] },
	scheduled: { name: "Report Guard", goal: reportGoal, criteria: reportCriteria, frames: [
		{
			status: "monitoring", batch: "Tuesday report · verified",
			label: "Scheduled", verified: 2,
			now: "Tuesday’s report is verified.", next: "Review Wednesday’s report.", wake: "Wed 09:00 local",
			events: ["Guard verified the Tuesday report.", "Next wake set for Wed 09:00 local."],
		},
		{
			status: "monitoring", batch: "Tuesday report · verified",
			label: "Reviewing", verified: 2, now: "Guard woke and is reviewing the plan.", next: "Choose the next task.",
			events: ["Scheduled timer fired. Guard started reviewing the plan."],
		},
		{
			status: "monitoring", batch: "Wednesday report",
			now: "The main agent is preparing the Wednesday report.", next: "Verify the report when the main agent stops.",
			events: ["Main agent received the instruction to prepare the Wednesday report."],
		},
	] },
	blocked: { ...release, sample: 2, frames: [targetStopped, reviewing, {
		status: "need_attention", label: "Needs approval", verified: 1,
		now: "Guard cannot read the verification sample.",
		next: "Review the access request in the main session.",
		events: ["Supervision blocked. Access to the sample is pending."],
		reply: "I need the verification sample to check the output. Review the access request in the main session.",
	}] },
	complete: { ...release, sample: 2, frames: [targetStopped, reviewing, {
		status: "completed", verified: 2,
		now: "Guard verified the agreed completion criteria.",
		next: "Open Progress to review both citations.",
		events: ["Guard verified the expected columns and field escaping. Goal completed."],
		reply: "The export matches the expected columns. The attached sample verifies field escaping.",
	}] },
	setup: {
		name: "supervisor",
		frames: [{ status: "configuring", now: "What should I supervise?", next: "Describe the goal and how to verify it.", events: [],
			reply: "Try: Check the CSV export until its columns and escaping match the sample." }],
	},
	ready: {
		...release,
		frames: [{ status: "idle", idle: "ready", now: "The Goal and completion criteria are saved.", next: "Start supervision.", events: ["Goal and completion criteria saved."] }],
	},
} satisfies Record<string, Scenario>;

type ScenarioName = keyof typeof scenarios;
const aliases: Record<string, ScenarioName> = { advancing: "working", waiting: "blocked" };
const sampleNames = Object.keys(scenarios) as ScenarioName[];
const previewCommands = [
	["/sample", "Choose a scenario"], ["/replay", "Replay scenario events"], ["/samples", "Open the message gallery"],
	["/check", "Show the current and next actions"], ["/configure", "Open settings"],
	["/start", "Start supervision"], ["/pause", "Pause supervision"], ["/resume", "Resume supervision"], ["/stop", "Stop supervision"],
	["/schedule", "Set interval in seconds (10–86400)"], ["/thinking", "Choose a thinking level"], ["/model", "Set the model label"],
] as const;
const scenarioHints: Record<ScenarioName, string> = {
	working: "Main agent working", reviewing: "Reviewing evidence", retry: "Automatic retry countdown",
	invalidated: "Outdated evidence", scheduled: "Next scheduled batch", blocked: "Waiting for approval",
	complete: "All checks verified", setup: "First-time setup", ready: "Ready to start",
};

function suggestions(text: string) {
	if (/^\/[a-z]*$/.test(text)) {
		return previewCommands.filter(([name]) => name.startsWith(text)).map(([name, hint]) => ({
			name, hint, value: ["/sample", "/replay", "/schedule", "/thinking", "/model"].includes(name) ? `${name} ` : name,
		}));
	}
	const match = /^(\/sample|\/replay|\/thinking) +([a-z]*)$/.exec(text);
	if (!match) return [];
	const [, command, prefix] = match;
	const choices = command === "/thinking" ? { low: "", medium: "", high: "" }
		: command === "/sample" ? { ...scenarioHints, paused: "Pause current sample", stopped: "Stop current sample" } : scenarioHints;
	return Object.entries(choices).filter(([name]) => name.startsWith(prefix) && name !== prefix)
		.map(([name, hint]) => ({ name, hint, value: `${command} ${name}` }));
}

const replayDelayMs = 2200;

function scenarioName(value: string): ScenarioName | undefined {
	if (Object.hasOwn(scenarios, value)) return value as ScenarioName;
	return Object.hasOwn(aliases, value) ? aliases[value] : undefined;
}

export class GuardPreview {
	readonly capturesViewportInput = true;
	private editor: Editor;
	private overlay: GuardOverlay;
	private sample: ScenarioName;
	private scenario: Scenario;
	private frame: Frame;
	private events: string[] = [];
	private messages: GuardMessage[] = [];
	private replayTimer?: ReturnType<typeof setTimeout>;
	private countdown?: ReturnType<typeof setInterval>;
	private deadline = 0;
	private interval = 86400;
	private model = "openai / gpt-6";
	private thinking = "high";

	constructor(private tui: TUI, private theme: Theme, keys: KeybindingsManager, done: () => void,
		initial: ScenarioName, private publish: (status: string, summary: string) => void) {
		this.sample = initial;
		this.scenario = scenarios[initial];
		this.frame = this.scenario.frames[0];
		this.editor = new Editor(tui, { borderColor: line => theme.fg("borderMuted", line), selectList: getSelectListTheme() }, { paddingX: 0 });
		this.editor.onChange = () => { this.overlay.resetCompletion(); tui.requestRender(); };
		this.editor.onSubmit = text => this.submit(text);
		this.overlay = new GuardOverlay(tui, theme, keys, this.editor, () => this.content(), done, suggestions);
		this.select(initial);
	}

	get focused(): boolean { return this.overlay.focused; }
	set focused(value: boolean) { this.overlay.focused = value; }

	private status() {
		const { status, idle } = this.frame;
		return guardBadge(this.theme, status, this.frame.label ?? (idle && idle[0].toUpperCase() + idle.slice(1)));
	}

	private primaryControl(): GuardOverlayContent["controls"][number] {
		switch (this.frame.status) {
			case "configuring": return [];
			case "completed": return [{ label: "Evidence", action: () => this.overlay.openTab(1) }, { label: "New goal", action: () => this.select("setup") }];
			case "idle": return [{ label: this.frame.idle === "ready" ? "Start" : "Resume", action: this.resume }];
			case "need_attention": return [{ label: "Grant in demo", color: "warning", action: () => this.select("working", true) }];
			case "monitoring": return [{ label: "Pause", action: this.pause }, ...(this.frame.retrySeconds ? [{ label: "Retry now", action: () => this.select("working", true) }] : [])];
		}
	}

	private content(): GuardOverlayContent {
		const { status, now, next, batch, wake } = this.frame;
		const { color, label } = this.status();
		const { name, goal, criteria } = this.scenario;
		const verified = this.frame.verified ?? 0;
		const evidence = goal === reportGoal
			? ["Publish receipt · Tuesday report delivered", "Ledger comparison · 1,248 of 1,248 rows matched"]
			: ["CSV header · id, name, amount", "Export fixture · quoted commas and embedded quotes passed"];
		const progress = guardProgress(criteria, criteria?.map((_, index) => index < verified
			? { status: "verified", citation: { id: `sample-${index + 1}`, excerpt: evidence[index] } }
			: { status: this.frame.invalidated ? "invalidated" : "pending" }),
			goal === releaseGoal && verified ? (status === "completed" ? 20 : 16) : null);
		const remaining = Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000));
		return {
			progress,
			name, caption: "DESIGN PREVIEW",
			status: label, signal: color, now,
			next: this.frame.retrySeconds ? `Retry in ${remaining}s · ${next}` : wake ? `${wake} · ${next}` : next,
			tone: status === "monitoring" || status === "completed" ? "active" : status === "idle" ? "neutral" : "warning",
			goal, batch,
			controls: [[
				...this.primaryControl(),
				{ label: "Sample", action: () => this.select(sampleNames[(sampleNames.indexOf(this.sample) + 1) % sampleNames.length]) },
				{ label: "Replay", action: this.scenario.frames.length > 1 ? () => this.select(this.sample, true) : undefined },
				{ label: "Settings", action: () => this.overlay.openTab(3) },
			]],
			conversation: this.messages,
			activity: [...this.events].reverse().join("\n\n") || "No events recorded.",
			configuration: `**Goal**\n\n${goal || "Describe your Goal in chat."}\n\n**Completion criteria**\n\n${criteria?.map(item => `- ${item}`).join("\n") || "Set when you confirm the Goal."}\n\n**Schedule**\n\n${reportGoal === goal ? `Every ${this.interval} seconds · replay uses a short sample delay` : "Review when the main agent stops"}\n\n**Model**\n\n${this.model} · ${this.thinking}`,
			inputHint: !this.editor.getText() ? status === "configuring" ? "Describe your goal" : "/sample, /replay, or message your Guard" : undefined,
			shortcutHint: "/sample lists scenarios · /replay plays events",
		};
	}

	private draw(): void {
		const { label, color } = this.status();
		const status = this.theme.style(label, { fg: parseColor(color), bold: true });
		this.publish(status, `${this.scenario.name} · ${status} · ${this.frame.wake ?? this.frame.now}`);
		this.tui.requestRender();
	}

	private record(events: string[]): void {
		if (!events.length) return;
		const time = new Date().toLocaleTimeString("en-GB");
		const entries = events.map(event => `${time}  ${event}`);
		this.events = [...this.events, ...entries].slice(-100);
		this.messages.push({ author: "Event processing", kind: "system", text: entries.join("\n") });
	}

	private apply(frame: Frame): void {
		clearInterval(this.countdown);
		const previous = this.status().name;
		this.frame = frame;
		const signal = this.status().name;
		if (signal !== previous || !this.messages.length) this.messages.push(statusLine(signal));
		if (frame.retrySeconds) {
			this.deadline = Date.now() + frame.retrySeconds * 1000;
			this.countdown = setInterval(() => {
				if (Date.now() >= this.deadline) this.apply({ ...working, events: ["Storage recovered. Verification resumed."] });
				else this.tui.requestRender();
			}, 1000);
		}
		this.record(frame.events);
		if (frame.reply) this.messages.push({ author: "Guard", finalResponse: true, text: frame.reply });
		this.messages = this.messages.slice(-100);
		this.draw();
	}

	private select(sample: ScenarioName, replay = false): void {
		this.cancelReplay();
		this.sample = sample;
		this.scenario = scenarios[sample];
		this.events = [];
		this.messages = [];
		const { frames, sample: index = 0 } = this.scenario;
		if (replay) {
			this.replay(0);
		} else {
			this.apply({ ...frames[index], events: frames.slice(0, index + 1).flatMap(frame => frame.events) });
		}
		this.overlay.showConversation("end");
	}

	private replay(index: number): void {
		const { frames } = this.scenario;
		this.apply(frames[index]);
		if (index + 1 < frames.length) this.replayTimer = setTimeout(() => this.replay(index + 1), replayDelayMs);
	}

	private pause = (): void => this.hold("paused");
	private resume = (): void => {
		if (this.frame.status === "completed") this.select("setup");
		else this.select(this.sample === "setup" || this.sample === "ready" || this.sample === "blocked" ? "working" : this.sample, true);
	};
	private hold(idle: "paused" | "stopped"): void {
		if (this.frame.status === "completed") return;
		this.cancelReplay();
		this.apply({ status: "idle", idle, batch: this.frame.batch, verified: this.frame.verified, invalidated: this.frame.invalidated,
			now: idle === "paused" ? "Supervision paused." : "Guard stopped.", next: "Resume when ready.",
			events: [idle === "paused" ? "Preview supervision paused." : "Preview worker stopped."],
		});
	}

	private reply(text: string): void {
		this.messages.push({ author: "Guard preview", finalResponse: true, text });
		this.messages = this.messages.slice(-100);
		this.overlay.showConversation("end");
	}

	private check = (): void => this.reply(`${this.frame.now}\n\n${this.frame.next}`);

	private submit(text: string): void {
		const value = text.trim();
		if (!value) return;
		this.editor.setText("");
		this.editor.addToHistory(text);
		const [command, argument] = value.split(/\s+/, 2);
		const sample = argument && scenarioName(argument);
		if (command === "/sample" && sample) this.select(sample);
		else if (command === "/replay" && (!argument || sample)) this.select(sample || this.sample, true);
		else if (command === "/sample" && (argument === "paused" || argument === "stopped")) this.hold(argument);
		else if (value === "/resume" || value === "/start") this.resume();
		else if (value === "/pause") this.pause();
		else if (value === "/stop") this.hold("stopped");
		else if (value === "/check") this.check();
		else if (value === "/configure") this.overlay.openTab(3);
		else if (value === "/samples") {
			this.cancelReplay();
			this.messages = createPreviewMessages();
			this.overlay.showConversation("start");
		} else if (/^\/schedule \d+$/.test(value) && Number(argument) >= 10 && Number(argument) <= 86400) {
			this.interval = Number(argument);
			this.reply(`Sample schedule changed to every ${this.interval} seconds.`);
		} else if (/^\/thinking (low|medium|high)$/.test(value)) {
			this.thinking = argument;
			this.reply(`Sample thinking level changed to ${this.thinking}.`);
		} else if (/^\/model \S/.test(value) && value.length <= 120) {
			this.model = value.slice(7).trim();
			this.reply(`Sample model label changed to ${this.model}.`);
		} else if (value.startsWith("/")) {
			this.reply(`Scenarios: ${sampleNames.join(", ")}. Use /sample <scenario> or /replay <scenario>. /samples opens the message gallery.`);
		} else {
			this.messages.push({ author: "You", text: value });
			this.reply("Message added to the preview conversation.");
		}
	}

	handleInput(data: string): void {
		if (matchesKey(data, "ctrl+r")) {
			if (this.frame.status === "monitoring") this.pause();
			else this.resume();
		} else if (matchesKey(data, "ctrl+k")) this.check();
		else if (matchesKey(data, "ctrl+s")) this.hold("stopped");
		else return this.overlay.handleInput(data);
		this.tui.requestRender();
	}

	handleMouse(event: TuiMouseEvent) { return this.overlay.handleMouse(event); }
	render(width: number): string[] { return this.overlay.render(width); }
	invalidate(): void { this.overlay.invalidate(); }
	private cancelReplay(): void {
		clearInterval(this.countdown);
		clearTimeout(this.replayTimer);
		this.replayTimer = undefined;
	}

	dispose(): void { this.cancelReplay(); }
}

export default function guardPreview(pi: ExtensionAPI): void {
	pi.registerCommand("guard-preview", {
		description: "Inspect the Guard overlay and replay sample events in Pi",
		handler: async (args, ctx) => {
			if (ctx.mode !== "tui") { ctx.ui.notify("Guard preview requires Pi interactive mode.", "error"); return; }
			const initial = args.trim() ? scenarioName(args.trim()) : "working";
			if (!initial) { ctx.ui.notify(`Preview scenarios: ${sampleNames.join(", ")}.`, "info"); return; }
			let preview: GuardPreview | undefined;
			try {
				await ctx.ui.custom<void>((tui, theme, keys, done) => {
					preview = new GuardPreview(tui, theme, keys, done, initial, (status, summary) => {
						ctx.ui.setStatus(previewKey, `🛡 Guard preview · ${status}`);
						ctx.ui.setWidget(previewKey, [summary]);
					});
					return preview;
				}, { overlay: true, overlayOptions: guardOverlayOptions });
			} finally {
				preview?.dispose();
				ctx.ui.setStatus(previewKey, undefined);
				ctx.ui.setWidget(previewKey, undefined);
			}
		},
	});
}
