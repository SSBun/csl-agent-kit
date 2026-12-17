import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { columns } from "./workspace-preview.ts";

const symbols = { pending: "○", ready: "◇", running: "⠋", completed: "✓", failed: "✗", blocked: "!", paused: "Ⅱ", retrying: "↻", cancelled: "−", recheck: "↺", skipped: "·" };
type State = keyof typeof symbols;
type Row = { id: string; title: string; state: State; meta: string; details: string[]; child?: boolean };
type Scene = [name: string, time: string, result: string, focus: string, states: State[]];
// S5 is inserted before S3 after the discovery. S6 is retired, not counted as done.
const scenes: Scene[] = [
	["Planning", "00:08", "Inspecting the resource model and overlay controls.", "plan", []],
	["Ready", "00:15", "Plan v1 saved. Both workers can start after S1.", "S1", ["ready", "pending", "pending", "pending", "pending"]],
	["Parallel", "00:48", "Two workers are preparing independent changes.", "S2", ["completed", "running", "running", "pending", "pending"]],
	["Blocked", "01:12", "A wrapped path selects the wrong file. Integration is blocked.", "S2", ["completed", "blocked", "completed", "pending", "pending"]],
	["Replanning", "01:19", "Paused S2 to add a row mapping check. Targets unchanged.", "plan", ["completed", "paused", "completed", "pending", "pending"]],
	["Revised", "01:32", "Plan v2 adds S5. Two completed steps were retained.", "S5", ["completed", "recheck", "completed", "pending", "cancelled", "running"]],
	["Failed", "01:57", "The first mapping attempt missed a scrolled continuation line.", "S5", ["completed", "recheck", "completed", "pending", "cancelled", "failed"]],
	["Retrying", "02:04", "Replaying the failing case with the viewport offset included.", "S5", ["completed", "recheck", "completed", "pending", "cancelled", "retrying"]],
	["Integration", "02:44", "Selection rechecked. Combining the two worker outputs.", "S4", ["completed", "completed", "completed", "running", "cancelled", "completed"]],
	["Self-check", "03:10", "Preview passed. Checking the default application arguments.", "check", ["completed", "completed", "completed", "completed", "cancelled", "completed"]],
	["Review", "03:38", "Both targets have evidence. Independent review is running.", "review", ["completed", "completed", "completed", "completed", "cancelled", "completed"]],
	["Verification", "04:12", "Review passed. Comparing the delivered files with the snapshot.", "verify", ["completed", "completed", "completed", "completed", "cancelled", "completed"]],
	["Completed", "04:26", "Preview verified. Default app invocation simulated, no app launched.", "finish", ["completed", "completed", "completed", "completed", "cancelled", "completed"]],
];
const steps = [
	["S1", "Inspect resource paths", "Main", "T1 · T2", "Read both sample records and resolve their paths.", "Two readable Markdown files", "13s"],
	["S2", "Build the document preview", "Worker A", "T1", "Render Markdown and preserve the selected item on return.", "Esc restores the same resource and scroll position", "42s"],
	["S3", "Connect the system opener", "Worker B", "T2", "Pass the selected path as a single argument.", "The opener receives the exact selected file", "36s"],
	["S4", "Integrate and verify controls", "Main", "T1 · T2", "Combine both changes and replay keyboard and mouse input.", "Selection, preview and opening agree on one file", "31s"],
	["S6", "Run a separate mouse check", "Main", "T1", "Replay mouse selection independently.", "Mouse selection matches keyboard selection", ""],
	["S5", "Map wrapped lines to resource IDs", "Main", "T1", "Associate each visible line with its source item.", "Clicking a continuation line selects its source file", "52s"],
];
function sample(index: number) {
	const [, , , , states] = scenes[index];
	const revised = index >= 5;
	const rows: Row[] = [];
	function add(id: string, title: string, state: State, meta: string, ...details: string[]) {
		rows.push({ id, title, state, meta, details });
	}
	add("start", "Started", "completed", "14:32:00", "Request captured · Resources overlay only");
	add("plan", "Planning", index === 0 || index === 4 ? "running" : "completed", revised ? "Plan v2" : index === 0 ? "Draft" : "Plan v1",
		"Approach  Inspect files, split preview and opening, then integrate.",
		revised ? "Changed   + S5 after S2 blocked · merge S6 into S4 · keep S1, S3" : index === 4 ? "Discovery  Long paths occupy multiple screen lines. Revise dependencies." : "Check     Simulate the opener without launching a desktop app.");
	const done = states.filter(s => s === "completed").length;
	const total = states.filter(s => s !== "cancelled").length;
	const stage: State = index < 2 ? "pending" : index === 3 ? "blocked" : index === 4 ? "paused" : index === 6 ? "failed" : index >= 9 ? "completed" : "running";
	add("build", "Implementation", stage, total ? `${done}/${total} steps` : "Awaiting plan");
	for (const k of revised ? [0, 1, 2, 5, 3, 4] : [0, 1, 2, 3, 4]) {
		const state = states[k];
		if (!state) continue;
		const [id, name, worker, targets, approach, expected, time] = steps[k];
		const waiting = k === 3 ? "S2 + S3" : k === 4 ? "S4" : "S1";
		const note = state === "blocked" ? "Blocked   A wrapped path maps to the next item. Pause integration."
			: state === "paused" ? "Paused    Waiting for a revised mapping plan."
			: state === "recheck" ? "Recheck   Resume after S5 and verify the original selection."
			: state === "failed" ? "Attempt 1  Wrong ID after scrolling six lines. Retry with the offset."
			: state === "retrying" ? "Attempt 2  Replaying the 43-column case with scroll offset."
			: state === "cancelled" ? "Changed   Covered by S4. Excluded from active step count."
			: state === "pending" ? `Waiting   ${waiting}` : state === "completed" ? `Result    ${expected}.` : `Approach  ${approach}`;
		rows.push({ id, title: `${id}  ${name}`, child: true, state,
			meta: [k === 5 ? "+ Added" : "", worker, state === "completed" ? time : state].filter(Boolean).join(" · "),
			details: [note, state === "completed" ? `Approach  ${approach}` : `Expected  ${expected}.`, `Targets   ${targets}`] });
	}
	const phase = (at: number): State => index < at ? "pending" : index === at ? "running" : "completed";
	const coverage = index >= 10 ? 2 : index === 9 ? 1 : 0;
	add("check", "Self-check", phase(9), `${coverage}/2 targets`, "T1  Select and preview both Markdown documents, then return.", "T2  Verify the path argument and handle missing files.");
	if (index >= 9) add("desktop", "Launch desktop app", "skipped", "Skipped · optional", "The opener is intercepted. No external application is launched in this sample.");
	add("review", "Independent review", phase(10), index > 10 ? "R2 · passed" : index === 10 ? "R2 · Reviewer" : "", "Scope  4 files · Resource access, selection and return paths", index > 10 ? "Report  No blocking findings." : "Check   Inspect the delivery snapshot independently.");
	add("verify", "Final verification", phase(11), index > 11 ? "Passed" : "", "Compare file hashes with the reviewed snapshot and recheck both targets.");
	add("finish", "Completed", index === 12 ? "completed" : "pending", index === 12 ? "14:36:26" : "", index === 12 ? "Delivered  Preview and opener integration · simulated evidence only" : "Requires current evidence, review and final verification.");
	return { rows, coverage, revised };
}

export async function workflowPreview(ctx: ExtensionContext) {
	let timer: ReturnType<typeof setInterval> | undefined;
	const stop = () => clearInterval(timer);
	try {
		await ctx.ui.custom<void>((tui, theme, keys, done) => {
			let index = 5, frame = 0, playing = false, next = 0, compact = false;
			let current = sample(index), selected = scenes[index][3];
			let offset = 0, max = 0, reveal = true, bodyTop = 0, hits: string[] = [], panelWidth = 0;
			const expanded = new Set([selected]);
			const visible = () => current.rows.filter(row => !row.child || expanded.has("build"));
			function change(delta: number) {
				index = (index + delta + scenes.length) % scenes.length;
				current = sample(index);
				selected = scenes[index][3];
				expanded.clear();
				if (index > 0 && index < 9) expanded.add("build");
				expanded.add(selected);
				offset = 0; reveal = true;
			}
			change(0);
			function toggle(id: string) {
				selected = id;
				if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
				reveal = true;
			}
			timer = setInterval(() => {
				if (!playing && !current.rows.some(row => row.state === "running")) return;
				if (playing && Date.now() >= next) {
					change(1); next = Date.now() + 3800;
					if (index === scenes.length - 1) playing = false;
				}
				frame++; tui.requestRender();
			}, 120);
			timer.unref();
			return {
				invalidate() { reveal = true; }, dispose: stop,
				handleInput(data) {
					if (keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) { stop(); return done(); }
					if (data === "p" || data === "P") {
						playing = !playing;
						if (playing && index === scenes.length - 1) change(1);
						next = Date.now() + 3800;
					} else {
						playing = false;
						if (matchesKey(data, "right") || matchesKey(data, "tab")) change(1);
						else if (matchesKey(data, "left") || matchesKey(data, "shift+tab")) change(-1);
						else if (matchesKey(data, "home")) change(-index);
						else if (matchesKey(data, "end")) change(scenes.length - 1 - index);
						else if (data === "i" || data === "I") { compact = !compact; reveal = true; }
						else if (data === " ") { selected = scenes[index][3]; if (selected.startsWith("S")) expanded.add("build"); reveal = true; }
						else if (matchesKey(data, "enter")) toggle(selected);
						else {
							const up = keys.matches(data, "tui.select.up") || matchesKey(data, "ctrl+p");
							const down = keys.matches(data, "tui.select.down") || matchesKey(data, "ctrl+n");
							if (!up && !down) return;
							const rows = visible();
							selected = rows[Math.max(0, Math.min(rows.length - 1, rows.findIndex(r => r.id === selected) + (up ? -1 : 1)))].id;
							reveal = true;
						}
					}
					tui.requestRender();
				},
				handleMouse(event: { type: string; x: number; y: number; button: string; wheelDelta?: number }) {
					const id = hits[event.y - bodyTop];
					if (event.type === "wheel") { playing = false; offset = Math.max(0, Math.min(max, offset + (event.wheelDelta ?? 0))); }
					else if (event.type === "click" && event.button === "left" && event.x > 0 && event.x < panelWidth - 1) {
						playing = false;
						if (id) toggle(id);
						else if (event.y === 1) change(event.x < panelWidth / 2 ? -1 : 1);
					}
					return { handled: true, render: event.type !== "move" };
				},
				render(width) {
					panelWidth = width;
					const w = Math.max(1, width - 4), height = Math.max(1, Math.floor(tui.terminal.rows * .9));
					const muted = (s: string) => theme.fg("muted", s), accent = (s: string) => theme.fg("accent", s), border = (s: string) => theme.fg("border", s);
					const [scene, elapsed, result] = scenes[index];
					const title = columns(accent(theme.bold(`Workflow · ${scene}`)), muted(`Sample ${index + 1}/${scenes.length}  ${elapsed}`), w);
					const header = [title, columns(theme.bold("Proposal resource preview"), muted(current.revised ? "Plan v2" : index ? "Plan v1" : "Draft"), w)];
					if (!compact && height >= 17) {
						const field = (label: string, value: string) => accent(label.padEnd(10)) + value;
						header.push(field("Preview", "Select a document, preview it and open it in the default app."), field("Result", result),
							field("Targets", `${current.coverage >= 1 ? "✓" : "○"} T1 Preview and return    ${current.coverage === 2 ? "✓" : "○"} T2 Open and recover`), field("Scope", "Proposal · Resources overlay"));
					} else if (height >= 10) header.push(columns(result, muted(`${current.coverage}/2 targets`), w));
					const lines: { id: string; text: string }[] = [];
					const rows = visible();
					for (const [i, row] of rows.entries()) {
						const open = expanded.has(row.id), focus = row.id === selected;
						const prefix = row.child ? (rows[i + 1]?.child ? "  ├─ " : "  └─ ") : "";
						const icon = row.state === "running" ? "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"[frame % 10] : symbols[row.state];
						const color = row.state === "completed" ? "success" : row.state === "failed" ? "error" : ["blocked", "paused", "recheck"].includes(row.state) ? "warning" : ["ready", "running", "retrying"].includes(row.state) ? "accent" : "muted";
						const label = muted(prefix) + theme.fg(color, icon) + (open ? " ▾ " : " ▸ ") + (focus ? accent(theme.bold(row.title)) : row.title);
						const meta = w < 66 && row.child ? row.state : row.meta;
						lines.push({ id: row.id, text: columns(label, theme.fg(color, meta), w) });
						if (open) {
							const indent = row.child ? (rows[i + 1]?.child ? "  │      " : "         ") : "    ";
							for (const text of row.details) for (const line of wrapTextWithAnsi(text, Math.max(2, w - indent.length))) lines.push({ id: row.id, text: muted(indent + line) });
						}
					}
					const size = Math.max(1, height - header.length - 5);
					max = Math.max(0, lines.length - size);
					if (reveal) {
						const first = lines.findIndex(line => line.id === selected);
						const last = first + lines.filter(line => line.id === selected).length - 1;
						offset = Math.max(0, Math.min(first, Math.max(offset, last - size + 1)));
						reveal = false;
					}
					offset = Math.min(offset, max);
					const body = lines.slice(offset, offset + size);
					bodyTop = header.length + 2;
					hits = body.map(line => line.id);
					const rule = border(`├${"─".repeat(w + 2)}┤`);
					function line(text: string) {
						const s = truncateToWidth(text, w);
						return border("│ ") + s + " ".repeat(Math.max(0, w - visibleWidth(s))) + border(" │");
					}
					const hints = `←→ Scene  ↑↓ Select  Enter Toggle  P ${playing ? "Pause" : "Play"}  I Header  Esc Close`;
					const footer = columns(muted(hints), max ? `${offset + 1}–${offset + body.length}/${lines.length}` : "", w);
					return [border(`╭${"─".repeat(w + 2)}╮`), ...header.map(line), rule, ...body.map(r => line(r.text)),
						...Array(size - body.length).fill(line("")), rule, line(footer), border(`╰${"─".repeat(w + 2)}╯`)]
						.slice(0, height).map(s => truncateToWidth(s, width));
				},
			};
		}, { overlay: true, overlayOptions: { anchor: "center", width: "96%", maxHeight: "90%", margin: 1 } });
	} finally { stop(); }
}
