import { createRequire } from "node:module";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { exposure, hostAllowed, toolCatalog, type Exposure, type ExposureRole } from "./subagent-exposure.ts";
import { roleTools } from "./subagent-registry.ts";
import { guardCatalogue } from "./guard-model.ts";
import { retention } from "./subagent-inventory.ts";
import { panelText } from "./panel-text.ts";
import { panelLanguage, savePanelLanguage, PANEL_STATUS_EVENT, showPanelStatus, savePanelStatus, guardDefaults, limits, loadReviewSettings, overrides, resolveTaskMode, saveReviewSettings, saveTaskMode,
	setOverride, subagentCapacity, THINKING_LEVELS, validateResolvedReview, type TaskMode, type ThinkingLevel } from "./csl-settings.ts";

const require = createRequire(import.meta.url);
const tabs = ["General", "Task", "Guard", "Subagent", "Review", "Memory"];
const profiles = ["analysis", "explorer", "reviewer", "agent", "worker"] as const;
const events = ["target_settled", "target_error", "timer"];
const eventName = (event: string) => ({ target_settled: "Target settled", target_error: "Target error", timer: "Timer" }[event] ?? event);
const eventLabels = events.map(eventName);
const inherit = "Inherit from parent";
type Row = { label: string; value: string; source: string; hint: string; open?: () => void; reset?: () => void };
type Editor = { title: string; choices?: readonly string[]; text: string; index: number; submit: (value: string) => void };
const number = (value: string) => {
	if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) throw new Error("Enter a positive integer.");
	return Number(value);
};
const message = (error: unknown) => String(error instanceof Error ? error.message : error).replace(/[\x00-\x1f\x7f]/g, " ");
const modelName = (model?: { provider: string; id: string }) => model ? `${model.provider}/${model.id}` : "Unavailable";

export function openSettings(pi: ExtensionAPI, ctx: ExtensionContext, refresh: () => void) {
	return ctx.ui.custom<void>((tui, theme, keys, done) => {
		let tab = 0, page = 1;
		let profile: ExposureRole | undefined;
		const positions = tabs.map(() => 0);
		let detailIndex = 0;
		let rows: Row[] = [];
		let editor: Editor | undefined;
		let loading: AbortController | undefined;
		let error = "";
		const position = () => profile ? detailIndex : positions[tab];
		function move(n: number) {
			if (profile) detailIndex = n;
			else positions[tab] = n;
		}
		function edit(title: string, text: string, submit: Editor["submit"], choices?: readonly string[]) {
			editor = { title, text: choices ? "" : text, index: Math.max(0, choices?.indexOf(text) ?? 0), choices, submit };
		}
		function add(label: string, value: string, source: string, hint: string, open?: Row["open"], reset?: Row["reset"]) {
			rows.push({ label, value, source, hint, open, reset });
		}
		let t = panelText();
		function general() {
			const languages = ["English", "简体中文"];
			const current = languages[Number(panelLanguage() === "zh-CN")];
			const save = (value: string) => {
				savePanelLanguage(value === languages[1] ? "zh-CN" : "en");
				t = panelText();
				pi.events.emit(PANEL_STATUS_EVENT, showPanelStatus());
			};
			add("Language", current, "User", "Sets the interface language for all projects. Reopen other panels to apply.",
				() => edit("Language", current, save, languages), () => save(languages[0]));
		}
		function tasks() {
			const options = { workspace: ctx.cwd, host: "pi", sessionId: ctx.sessionManager.getSessionId() };
			const state = resolveTaskMode(options);
			add("Effective mode", state.mode, state.source, "Session overrides project, then global. Changes apply on the next turn.");
			for (const scope of ["session", "project", "global"] as const) {
				const save = (value: string) => { saveTaskMode(scope, value as TaskMode, options); refresh(); };
				const value = state.layers[scope];
				add(scope, value, value === "inherit" ? "Inherited" : scope, "Solo skips framework confirmations. Host approvals and quality gates remain.",
					() => edit(`${scope} mode`, value, save, ["inherit", "confirm", "solo"]), () => save("inherit"));
			}
			const enabled = showPanelStatus();
			const change = (value: boolean) => {
				savePanelStatus(value);
				pi.events.emit(PANEL_STATUS_EVENT, value);
			};
			add("Show status text", enabled ? "On" : "Off", "User", "Enter or Space toggles labels for tasks, proposals and subagents immediately. Icons stay visible.",
				() => change(!enabled), () => change(false));
		}
		function review() {
			const current = loadReviewSettings();
			for (const field of ["model", "thinking"] as const) {
				const save = (value: string) => {
					const next = loadReviewSettings();
					if (value === inherit) delete next[field];
					else {
						if (field === "model") next.model = value;
						else next.thinking = value as ThinkingLevel;
						validateResolvedReview(next, ctx, pi.getThinkingLevel());
					}
					saveReviewSettings(next);
				};
				const label = field === "model" ? "Review model" : "Thinking level";
				add(label, current[field] ?? inherit, current[field] ? "User" : "Inherited", "Used for new reviewers. Reset either override independently.",
					() => edit(label, current[field] ?? inherit, save, [inherit, ...(field === "model" ? ctx.modelRegistry.getAvailable().map(modelName).sort() : THINKING_LEVELS)]), () => save(inherit));
			}
			add("Resolved model", current.model ?? modelName(ctx.model), "Effective", "The parent supplies any unset fields.");
			add("Resolved thinking", current.thinking ?? pi.getThinkingLevel(), "Effective", "The selected model must support this level.");
			try {
				validateResolvedReview(current, ctx, pi.getThinkingLevel());
				add("Compatibility", "Available · supported", "Checked", "The launch resolver checks again at dispatch.");
			} catch (e) { add("Compatibility", "Unavailable", "Error", message(e)); error = message(e); }
		}
		async function chooseGuard() {
			const controller = loading = new AbortController();
			try {
				const models = await guardCatalogue(controller.signal);
				if (!models || controller.signal.aborted) return;
				const saved = guardDefaults.loadDefaults();
				edit("Guard model", modelName(saved?.model ?? ctx.model), value => {
					const model = models.find(m => modelName(m) === value)!;
					edit("Guard thinking level", saved?.thinkingLevel ?? pi.getThinkingLevel(), level => {
						guardDefaults.saveDefaults({ model: { provider: model.provider, id: model.id }, thinkingLevel: level as ThinkingLevel });
					}, model.levels);
				}, models.map(modelName));
			} catch (e) { if (!controller.signal.aborted) error = message(e); }
			finally { if (loading === controller) { loading = undefined; tui.requestRender(); } }
		}
		function guard() {
			let saved;
			try { saved = guardDefaults.loadDefaults(); }
			catch (e) {
				add("Guard model", "Invalid", "Error", `${message(e)} · R clears this model pair.`, undefined, guardDefaults.clearDefaults);
				return;
			}
			const source = saved ? "User" : "Inherited";
			const hint = "New Guards only. Model and thinking save together. R resets both.";
			add("Default model", modelName(saved?.model ?? ctx.model), source, hint, chooseGuard, guardDefaults.clearDefaults);
			add("Thinking level", saved?.thinkingLevel ?? pi.getThinkingLevel(), source, hint, chooseGuard, guardDefaults.clearDefaults);
			const raw = overrides("guard");
			let invalid = false;
			for (const key of ["goalMode", "schedule", "dispatchHooks"]) {
				try { guardDefaults.policy({ [key]: raw[key] }); }
				catch (e) {
					invalid = true;
					add(key, "Invalid", "Error", `${message(e)} · R resets this field.`, undefined, () => setOverride("guard", key));
				}
			}
			if (invalid) return;
			const { goalMode, schedule, dispatchHooks } = guardDefaults.policy(raw);
			function option(key: string, label: string, value: string, help: string, open: () => void) {
				add(label, value, key in raw ? "User" : "Default", help, open, () => setOverride("guard", key));
			}
			option("goalMode", "Goal mode", goalMode, "Single stops on completion. Scheduled repeats after verification.", () =>
				edit("Goal mode", goalMode, v => setOverride("guard", "goalMode", v), ["single", "scheduled"]));
			if (goalMode === "scheduled" || (dispatchHooks ?? events).includes("timer")) {
				option("schedule", "Schedule", schedule.cron ? `${schedule.cron} · ${schedule.timeZone}` : `${schedule.intervalSeconds} s`, "Check interval or cron with IANA zone. Scheduled also uses it between batches.", () =>
					edit("Schedule type", schedule.cron ? "Cron" : "Interval", kind => {
						if (kind === "Interval") edit("Seconds · 10–31536000", String(schedule.intervalSeconds ?? 300), v => setOverride("guard", "schedule", { intervalSeconds: number(v) }));
						else edit("Cron · minute hour day month weekday", schedule.cron ?? "", cron => edit("IANA time zone", schedule.timeZone ?? "UTC", timeZone => setOverride("guard", "schedule", { cron, timeZone })));
					}, ["Interval", "Cron"]));
			} else add("Schedule", "Event-driven", "Single", "Choose Scheduled to edit the interval or cron expression.");
			const policy = !dispatchHooks ? "System default" : dispatchHooks.length ? "Custom" : "Observe only";
			option("dispatchHooks", "Dispatch policy", policy, "Observe only disables automatic instructions. Explicit creation options take precedence.", () =>
				edit("Dispatch policy", policy, value => {
					if (value !== "Custom") return setOverride("guard", "dispatchHooks", value === "Observe only" ? [] : undefined);
					const sets = Array.from({ length: 7 }, (_, i) => events.filter((_, bit) => (i + 1) & (1 << bit)));
					const labels = sets.map(set => set.map(eventName).join(" + "));
					edit("Allowed dispatch events", events.filter(e => (dispatchHooks ?? events).includes(e)).map(eventName).join(" + "), label => setOverride("guard", "dispatchHooks", sets[labels.indexOf(label)]), labels);
				}, ["System default", "Observe only", "Custom"]));
			for (const event of events) {
				const selected = dispatchHooks ?? events;
				const enabled = selected.includes(event);
				add(eventName(event), enabled ? "Enabled" : "Disabled", policy, "Space toggles this event for new Guards. An empty set means observe only.", () => setOverride("guard", "dispatchHooks", enabled ? selected.filter(e => e !== event) : [...selected, event]));
			}
		}
		function permissions(role: ExposureRole) {
			let policy: Exposure;
			try { policy = exposure(role); }
			catch (e) {
				add("Exposure", "Invalid", "Error", `${message(e)} · R restores defaults.`, undefined, () => setOverride(role, "exposure"));
				return;
			}
			const change = (patch: Exposure) => setOverride(role, "exposure", { ...exposure(role), ...patch });
			const toggle = (list: string[], name: string) => list.includes(name) ? list.filter(n => n !== name) : [...list, name];
			for (const name of roleTools(role)) {
				const fixed = role === "reviewer" && name === "read";
				const disabled = policy.disabledTools ?? [];
				add(name, disabled.includes(name) ? "Off" : "On", "Role tool", fixed ? "Required for independent review." : "Toggle this role tool. Existing grants still apply.",
					fixed && !disabled.includes(name) ? undefined : () => change({ disabledTools: toggle(disabled, name) }));
			}
			if (role !== "agent") return;
			const memory = overrides(role).memory !== false;
			add("Project memory", memory ? "On" : "Off", "Agent", "Allow native recall in registered projects. Environment opt-out still applies.", () => setOverride(role, "memory", !memory));
			add("Agent Rules", policy.rules === false ? "Off" : "On", "Agent", "Include host rules for new runs. Host permission checks always apply.", () => change({ rules: policy.rules === false }));
			add("Skills", Array.isArray(policy.skills) ? `${policy.skills.length} selected` : policy.skills === false ? "Off" : "On", "Agent", "Enter all, none or comma-separated Skill names. A run must request each Skill.",
				() => edit("Skills", Array.isArray(policy.skills) ? policy.skills.join(",") : policy.skills === false ? "none" : "all", v => change({ skills: v === "all" ? true : v === "none" ? false : v.split(",").map(n => n.trim()).filter(Boolean) })));
			const catalog = toolCatalog(pi);
			const selected = policy.hostTools ?? catalog.filter(t => t.status === "Available" && hostAllowed(t.name, {})).map(t => t.name);
			add("Host tools", policy.hostTools ? `${selected.length} selected` : "Compatibility", "Agent", "Edit exact names, including mcp:<method>. Empty disables all. R restores compatibility. Selecting a tool pins the current list.",
				() => edit("Host tools", selected.join(","), v => {
					const names = [...new Set(v.split(",").map(n => n.trim()).filter(Boolean))];
					if (names.some(n => !hostAllowed(n, { hostTools: names }))) throw new Error("Invalid or reserved tool name");
					change({ hostTools: names });
				}), () => change({ hostTools: undefined }));
			for (const { name, status } of catalog) {
				if (status !== "Available") add(name, status, "Host", "Unavailable for direct delegation. Scoped tools use role grants.");
				else add(name, selected.includes(name) ? "On" : "Off", "Host", "Toggle eligibility. Each run must request the tool. Approval rules still apply.", () => change({ hostTools: toggle(selected, name) }));
			}
		}
		function agents() {
			if (!profile) {
				for (const role of profiles) {
					let summary: string;
					try {
						const { maxTurns, timeoutMs } = limits(role === "worker" ? "explorer" : role, undefined, role);
						summary = `${maxTurns} ${t("turns")} · ${timeoutMs / 1000} ${t("s")}`;
					} catch { summary = "Invalid limits · open to repair"; }
					add(role, summary, "Profile", "Edit new runs only. Resumed agents keep their original limits.", () => { profile = role; detailIndex = 0; });
				}
				add("Retention", `${retention()} ${t("days")}`, "Local", "1–36500 days. Changes cleanup previews only. No automatic deletion.", () => edit("Retention days", String(retention()), v => retention(number(v))), () => retention(30));
				add("Automatic cleanup", "Disabled", "Fixed", "Cleanup requires a separate preview and confirmation.");
				const capacity = subagentCapacity();
				add("Concurrent runs", String(capacity.concurrency), "System limit", "Additional runs wait for admission.");
				add("Run records", String(capacity.maxRecords), "System limit", "Collect outstanding results to free capacity.");
				return;
			}
			const role = profile;
			if (role === "worker") {
				add("Workspace", "Draft only", "Fixed", "Worker uses Explorer limits and exact draft grants.");
				return permissions(role);
			}
			const raw = overrides(role);
			const reviewer = role === "reviewer";
			const config = reviewer ? loadReviewSettings() : {};
			const go = reviewer ? () => { profile = undefined; tab = tabs.indexOf("Review"); } : undefined;
			const hint = reviewer ? "Enter opens Review settings." : "Follows the parent at launch.";
			add("Model", config.model ?? modelName(ctx.model), config.model ? "Review" : "Inherited", hint, go);
			add("Thinking", config.thinking ?? pi.getThinkingLevel(), config.thinking ? "Review" : "Inherited", hint, go);
			for (const key of ["maxTurns", "timeoutMs", "maxTokens"] as const) {
				const label = { maxTurns: "Max turns", timeoutMs: "Timeout (seconds)", maxTokens: "Token budget" }[key];
				const help = { maxTurns: `1–${role === "analysis" ? 30 : 300} turns`, timeoutMs: "1–600 seconds", maxTokens: "Checked at turn boundaries. R removes the budget." }[key];
				let values;
				try { values = limits(role, { [key]: raw[key] }); }
				catch (e) {
					add(label, "Invalid", "Error", `${message(e)} · R resets this field.`, undefined, () => setOverride(role, key));
					continue;
				}
				const value = key === "maxTokens" && !(key in raw) ? "" : String(values[key] / (key === "timeoutMs" ? 1000 : 1));
				add(label, value || "Unlimited", key in raw ? "User" : "Default", help, () => edit(`${label} · ${help}`, value, v => setOverride(role, key, number(v) * (key === "timeoutMs" ? 1000 : 1))), () => setOverride(role, key));
			}
			add("Workspace", role === "analysis" ? "No tools" : role === "agent" ? "Explicit delegation" : "Read-only · explicit grants", "Fixed", "Permissions are granted per request.");
			permissions(role);
		}
		let probe: AbortController | undefined;
		let embedding: { mode: string; state: string } | undefined;
		function probeEmbedding() {
			probe?.abort();
			const request = probe = new AbortController();
			embedding = undefined;
			const cli = fileURLToPath(new URL("../../bin/csl-agent-kit.js", import.meta.url));
			execFile(process.execPath, [cli, "memory", "embedding", "status", "--json"],
				{ cwd: ctx.cwd, signal: request.signal, timeout: 5000 }, (err, stdout) => {
					if (request.signal.aborted) return;
					try { if (!err) embedding = JSON.parse(stdout).data; } catch { /* Show a failed probe below. */ }
					embedding ??= { mode: "Unknown", state: "Check failed" };
					if (tabs[tab] === "Memory") { reload(); tui.requestRender(); }
				});
		}
		function memory() {
			const { control } = require("../../bin/memory/formation/control.js");
			const agent = (...args: string[]) => control("agent", args, ctx.cwd);
			try {
				const { enabled, projectId, worker } = agent("status");
				const value = enabled ? "Enabled" : "Disabled";
				add("Memory Agent", value, "Project", enabled ? "Run /reload after enabling. Disabling stops capture and keeps saved memories." : "Enabling sends future visible exchanges to the Memory model. Run /reload after enabling.", () =>
					edit(enabled ? "Automatic memory · this project" : "Send future exchanges to the Memory model?", value, choice => {
						if (choice === value) return;
						const current = agent("status");
						if (current.projectId !== projectId || current.enabled !== enabled) throw new Error("Project changed. Cancel and refresh.");
						if (enabled) agent("disable");
						else agent("enable", projectId);
					}, ["Disabled", "Enabled"]));
				add("Worker", worker ?? "disabled", "Project", `${t("Project ID")}: ${projectId}. ${t("An idle worker starts when needed.")}`);
			} catch (e) {
				const missing = (e as { code?: string }).code === "PROJECT_NOT_INITIALIZED";
				add("Memory Agent", missing ? "Not initialized" : "Unavailable", "Project", missing ? "Run csl-agent-kit memory init in this project, then refresh." : message(e));
			}
			const inheritPi = "Use saved Pi default";
			let selected = inheritPi;
			let resolved = "Not configured";
			let hint = "Applies to all projects. R removes the override and uses the saved Pi default.";
			try {
				const model = control("model", ["show"], ctx.cwd);
				resolved = message(modelName(model));
				if (model.source === "memory") selected = resolved;
			} catch (e) { hint = message(e); }
			const reset = () => {
				try { control("model", ["reset"], ctx.cwd); }
				catch (e) { if ((e as { code?: string }).code !== "MODEL_MISSING") throw e; }
			};
			add("Memory model", selected, "User", hint, () => edit("Memory model · all projects", selected,
				v => v === inheritPi ? reset() : control("model", ["set", v], ctx.cwd),
				[inheritPi, ...ctx.modelRegistry.getAvailable().map(modelName).sort()]), reset);
			add("Resolved model", resolved, "Effective", "Uses the saved Pi default unless overridden. Session model changes do not apply.");
			add("Embedding", embedding?.state ?? "Checking…", embedding?.mode === "disabled" ? "Environment" : embedding?.mode ?? "Service", "Hybrid search needs a model and an index. Keyword search remains available without embeddings.", probeEmbedding);
			add("Refresh status", "Enter", "Live", "Read project and service status without starting inference or indexing.", probeEmbedding);
		}
		function reload() {
			rows = [];
			try { [general, tasks, guard, agents, review, memory][tab](); }
			catch (e) { error = message(e); add("Configuration error", "Check settings", "Error", error); }
			move(Math.min(position(), rows.length - 1));
		}
		reload();
		const choiceText = (value: string) => value.split(" + ").map(t).join(" + ");
		const filtered = (e: Editor) => e.choices?.filter(v => [v, choiceText(v)].some(label => label.toLowerCase().includes(e.text.toLowerCase())));
		return {
			invalidate() {},
			dispose() { loading?.abort(); probe?.abort(); },
			handleInput(data) {
				const cancel = keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c");
				const enter = keys.matches(data, "tui.select.confirm");
				const delta = keys.matches(data, "tui.select.down") ? 1 : keys.matches(data, "tui.select.up") ? -1 : keys.matches(data, "tui.select.pageDown") ? page : keys.matches(data, "tui.select.pageUp") ? -page : 0;
				const active = editor;
				try {
					if (cancel) {
						if (loading) { loading.abort(); loading = undefined; }
						else if (active) editor = undefined;
						else if (profile) profile = undefined;
						else return done();
					} else if (loading) return;
					else if (active) {
						const list = filtered(active);
						if (enter) {
							if (list && !list.length) return;
							editor = undefined;
							active.submit(list ? list[active.index] : active.text.trim());
						} else {
							if (delta && list) active.index = Math.max(0, Math.min(list.length - 1, active.index + delta));
							else {
								if (matchesKey(data, "backspace")) active.text = active.text.slice(0, -1);
								else if (matchesKey(data, "ctrl+u")) active.text = "";
								else if ((/^[ -~]$/.test(data) || (list && /^\p{Script=Han}+$/u.test(data))) && active.text.length + data.length <= 256) active.text += data;
								else return;
								active.index = 0;
							}
							error = "";
							return;
						}
					} else if (matchesKey(data, "tab") || matchesKey(data, "shift+tab")) {
						profile = undefined;
						tab = (tab + (matchesKey(data, "tab") ? 1 : tabs.length - 1)) % tabs.length;
						if (tabs[tab] === "Memory") probeEmbedding();
					} else if (delta) { move(Math.max(0, Math.min(rows.length - 1, position() + delta))); return; }
					else if (enter || (data === " " && (rows[position()].label === "Show status text" || eventLabels.includes(rows[position()].label)))) rows[position()].open?.();
					else if (data === "r" || data === "R") rows[position()].reset?.();
					else return;
					error = "";
					if (!editor && !loading) reload();
				} catch (e) { editor = active; error = message(e); }
				finally { tui.requestRender(); }
			},
			render(width) {
				const w = Math.max(1, width - 4);
				const height = Math.max(7, Math.floor(tui.terminal.rows * .85) - 2);
				const accent = (s: string) => theme.fg("accent", s);
				const muted = (s: string) => theme.fg("muted", s);
				const border = (s: string) => theme.fg("border", s);
				const line = (s: string) => {
					const text = truncateToWidth(s.replace(/[\r\n\t]/g, " "), w);
					return border("│ ") + text + " ".repeat(Math.max(0, w - visibleWidth(text))) + border(" │");
				};
				const timing = ["Applies immediately", rows[position()]?.label === "Show status text" ? "Applies immediately" : "Next turn", "New Guards", "New runs · local storage", "New reviewers", "Memory settings"][tab];
				const title = `${t("CSL Agent Kit Settings")}   ·   ${t(timing)}`;
				const nav = tabs.map(t).map((name, i) => i === tab ? accent(`[${name}]`) : muted(name)).join(w < 48 ? " " : "    ");
				const head = [theme.bold(title), visibleWidth(nav) > w ? accent(`[${t(tabs[tab])}]`) : nav, border("─".repeat(w))];
				const body: string[] = [];
				let focus = 0;
				const selected = rows[position()];
				if (loading) body.push(t("Loading Guard models…"));
				else if (editor) {
					head.push(accent(editor.title.split(" · ").map(t).join(" · ")), `${t(editor.choices ? "Filter" : "Value")} › ${editor.text}▏`);
					const list = filtered(editor);
					if (list) {
						focus = editor.index;
						list.forEach((v, i) => body.push(i === focus ? accent(`› ${choiceText(v)}`) : `  ${choiceText(v)}`));
						if (!list.length) body.push(muted(t("No matches")));
					}
				} else {
					const sections: Record<string, string> = { Language: "Panels", "Memory Agent": "Automatic learning", "Memory model": "Formation", Embedding: "Retrieval", "Show status text": "Session panel", "Effective mode": "Confirmation", "Default model": "Model", "Goal mode": "Supervision", "Dispatch policy": "Dispatch", analysis: "Agent profiles", Retention: "Storage", "Concurrent runs": "Execution", "Review model": "Reviewer", "Resolved model": "Effective configuration", Model: profile ?? "", "Max turns": "Execution limits", Workspace: "Access" };
					rows.forEach((r, i) => {
						if (sections[r.label]) body.push(muted(t(sections[r.label]).toUpperCase()));
						const chosen = i === position();
						if (chosen) focus = body.length;
						const name = t(r.label);
						const label = `${chosen ? "›" : " "} ${name[0].toUpperCase()}${name.slice(1)}`;
						const suffix = `${t(r.source)}${r.open ? "  ›" : ""}`;
						const value = t(r.value);
						const content = label + " ".repeat(w >= 56 ? Math.max(2, 24 - visibleWidth(label)) : 2) + value;
						const gap = w - visibleWidth(content) - visibleWidth(suffix);
						if (gap >= 2) body.push((chosen ? accent(content) : content) + " ".repeat(gap) + muted(suffix));
						else body.push(...wrapTextWithAnsi(`${label}  ${value} · ${suffix}`, w).map(s => chosen ? accent(s) : s));
					});
				}
				const hint = error || t(editor ? "Ctrl+U clear · Enter confirm · Esc cancel" : selected.hint);
				const foot = wrapTextWithAnsi(hint, w).slice(0, height < 15 ? 1 : 3).map(s => error ? theme.fg("error", s) : muted(s));
				if (!editor) foot.push(muted(t(w < 54 ? "Tab views · Enter edit · Esc back" : "↑↓ Move   Enter Edit   Tab Views   R Reset   Esc Back")));
				while (head.length + foot.length + 3 > height && head.length > 1) head.shift();
				page = Math.max(1, height - head.length - foot.length - 2);
				const start = Math.max(0, Math.min(focus - Math.floor(page / 2), body.length - page));
				const visible = Array.from({ length: page }, (_, i) => body[start + i] ?? "");
				return [border(`╭${"─".repeat(w + 2)}╮`), ...[...head, ...visible, ...foot].map(line), border(`╰${"─".repeat(w + 2)}╯`)].map(s => truncateToWidth(s, width));
			},
		};
	}, { overlay: true, overlayOptions: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } });
}
