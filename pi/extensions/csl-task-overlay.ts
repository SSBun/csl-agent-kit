/**
 * csl-task-overlay — Pi widget that surfaces workspace tasks.
 *
 * Renders a live panel above the editor from the active Task storage root. Task state
 * stays workspace-shared; a Pi custom entry stores only the current session's
 * focused task.
 *
 * Refresh triggers:
 *   - `session_start`: restore focus, paint, and start a five-second timer.
 *   - `session_tree`: restore focus after branch navigation.
 *   - `/tasks`: print the 20 most recent workspace tasks grouped by status.
 *   - `session_shutdown`: stop the refresh timer.
 *
 * Headless (`ctx.hasUI === false`): no widget is registered.
 *
 * Format parsed (per `task`):
 *   `- [Title](tasks/slug.md) — Status (YYYY-MM-DD HH:MM)`
 * Status words (English canonical + legacy Chinese):
 *   Pending / In Progress / In Review / Paused / Completed / Blocked / Cancelled
 *   待办 / 进行中 / 审查中 / 已完成 / 未标注
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { Container, getCapabilities, hyperlink, Text, truncateToWidth, visibleWidth, type TUI } from "@earendil-works/pi-tui";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT, type PanelContent } from "../lib/panel.ts";

const require = createRequire(import.meta.url);
// Reload the complete Task dependency group, not just the panel's direct module.
for (const name of ["topic-core", "task-core", "task-evidence", "task-reports", "task-storage"]) {
	delete require.cache[require.resolve(`../../skills/meta/task-core-lib/shared/lib/${name}.js`)];
}
const topics = require("../../skills/meta/task-core-lib/shared/lib/topic-core.js");
const storage = require("../../skills/meta/task-core-lib/shared/lib/task-storage.js");
const TOPIC_LIMIT = 5;

interface TopicRow {
	title: string;
	file?: string;
	focused: boolean;
}

/** Navigation only: never use freshness or lifecycle commands to populate UI. */
function loadTopicRows(cwd: string, focusedTaskId?: string): TopicRow[] {
	const rows: TopicRow[] = [];
	let focusedFile: string | undefined;
	if (focusedTaskId && TASK_ID.test(focusedTaskId)) {
		try {
			const taskFile = topics.safePath(cwd, `tasks/tasks/${focusedTaskId}.md`);
			const binding = topics.taskTopic(readFileSync(taskFile, "utf8"));
			if (binding) {
				try {
					const location = topics.resolveReference(cwd, binding.reference, binding.repository);
					focusedFile = topics.safePath(location.workspace, `tasks/topics/${location.id}.md`);
					const topic = topics.readTopic(location.workspace, location.id);
					rows.push({ title: topic.title, file: focusedFile, focused: true });
				} catch {
					rows.push({ title: `${binding.reference} (unavailable)`, focused: true });
				}
			}
		} catch {
			// A malformed binding must not invent membership or break the task panel.
		}
	}
	let index: string;
	try {
		index = readFileSync(topics.safePath(cwd, "tasks/topics.md"), "utf8");
	} catch {
		return rows;
	}
	const seen = new Set<string>();
	for (const line of index.split("\n")) {
		if (rows.length >= TOPIC_LIMIT) break;
		const match = INDEX_LINE.exec(line);
		const id = match && /^topics\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(match[2])?.[1];
		if (!id || seen.has(id)) continue;
		seen.add(id);
		try {
			const topic = topics.readTopic(cwd, id);
			if (topic.state !== "Active" || topic.file === focusedFile) continue;
			rows.push({ title: topic.title, file: topic.file, focused: false });
		} catch {
			// One unavailable record must not hide other valid topics.
		}
	}
	return rows;
}

function renderIndexHeading(label: string, cwd: string, index: string, linkTitles: boolean): string {
	return linkTitles ? hyperlink(label, pathToFileURL(join(cwd, storage.layout(cwd).root, index)).href) : label;
}

function renderTopicLines(rows: TopicRow[], linkTitles: boolean, theme: Theme, cwd: string): string[] {
	return [renderIndexHeading("📁 Topics", cwd, "topics.md", linkTitles), ...rows.map((row, index) => {
		const title = row.title.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
		const label = linkTitles && row.file ? hyperlink(title, pathToFileURL(row.file).href) : title;
		// Resolve semantic colors during rendering so theme changes do not leave stale ANSI.
		const prefix = index === rows.length - 1 ? "└─" : "├─";
		return `${prefix} ${row.focused ? theme.bold(theme.fg("accent", label)) : label}`;
	})];
}

const WIDGET_KEY = "csl-tasks";
const FOCUS_ENTRY_TYPE = "csl-task-focus";
const TASK_INDEX = "tasks.md";
const REFRESH_INTERVAL_MS = 5_000;

/** One parsed index entry. `progress` is filled lazily from the task file. */
interface TaskRow {
	title: string;
	status: Status;
	/** Index-relative path to the task file, e.g. `tasks/slug.md`. */
	path: string;
	/** Target step progress `done/total`, or undefined when the task has no Target. */
	progress?: string;
}

type Status = "pending" | "in_progress" | "in_review" | "paused" | "completed" | "blocked" | "cancelled" | "aborted" | "unknown";

const STATUS_WORDS: Record<string, Status> = {
	// English canonical
	pending: "pending",
	"in progress": "in_progress",
	"in review": "in_review",
	paused: "paused",
	completed: "completed",
	blocked: "blocked",
	cancelled: "cancelled",
	aborted: "aborted",
	deprecated: "aborted",
	// Legacy Chinese
	待办: "pending",
	进行中: "in_progress",
	审查中: "in_review",
	已暂停: "paused",
	已完成: "completed",
	未标注: "unknown",
};

const GLYPH: Record<Status, string> = {
	pending: "⏳",
	in_progress: "🔄",
	in_review: "🔍",
	paused: "⏸️",
	completed: "✅",
	blocked: "🚫",
	cancelled: "⏹️",
	aborted: "⛔",
	unknown: "❓",
};

/** How many recent tasks the widget shows. `tasks/tasks.md` is newest-first. */
const RECENT_LIMIT = 6;
/** How many recent tasks `/tasks` prints before grouping by status. */
const TASKS_COMMAND_LIMIT = 20;

/** Match `- [Title](path) — Status (...)`. Captures path for progress lookup. */
const INDEX_LINE = /^\s*-\s+\[(.+?)\]\(([^)]+)\)\s*[—-]\s*(.+?)\s*$/;
const CANONICAL_TASK_PATH = /^tasks\/([a-z0-9-]+)\.md$/;
const TASK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Parse a status tail like `In Progress (2026-07-25 11:30)` or `已完成（...）`
 * down to a canonical Status. Unknown tails resolve to `unknown`.
 */
function parseStatus(tail: string): Status {
	// Drop a trailing `(...)` or `（...）` timestamp, then trim.
	const head = tail.replace(/\s*[（(].*[)）]\s*$/, "").trim().toLowerCase();
	return STATUS_WORDS[head] ?? "unknown";
}

/**
 * Read and parse the active Task index. Returns [] when the file is missing or
 * unreadable — the overlay stays hidden. Synchronous and cheap: the index is a
 * flat list, not the task bodies. `path` is filled for later progress lookup.
 */
function loadTasks(cwd: string): TaskRow[] {
	let text: string;
	try {
		text = readFileSync(storage.taskPath(cwd, TASK_INDEX), "utf8");
	} catch {
		return [];
	}
	const rows: TaskRow[] = [];
	for (const line of text.split("\n")) {
		const match = INDEX_LINE.exec(line);
		if (!match) continue;
		rows.push({ title: match[1].trim(), path: match[2].trim(), status: parseStatus(match[3]) });
	}
	return rows;
}

/**
 * Per-cwd cache of `taskFilePath → progress string | undefined`.
 * Reading the Target section of every visible task file on each repaint would
 * be wasteful; cache the result and invalidate on task-file writes.
 */
const progressCache = new Map<string, string | undefined>();

/** Drop progress cache entries whose source file lives under `<cwd>/tasks/`. */
function invalidateProgressCache(cwd: string): void {
	const root = storage.taskPath(cwd);
	for (const key of progressCache.keys()) {
		if (key.startsWith(root)) progressCache.delete(key);
	}
}

/**
 * Match a markdown checkbox line: `- [x] ...` or `- [ ] ...`. Used only inside a
 * `## Target` section, which the `task` contract defines as
 * the single checkbox list with stable IDs (T1, T2, ...).
 */
const CHECKBOX = /^\s*-\s+\[([ xX])\]/;

/**
 * Read `<cwd>/<indexRelativePath>` and count Target checkboxes. Returns
 * `"done/total"` when the task has a Target with at least one checkbox, else
 * undefined (no progress to show). The index path is relative to the project
 * root (`tasks/slug.md`), so resolve under `tasks/`.
 */
function loadProgress(cwd: string, indexPath: string): string | undefined {
	let abs: string;
	try { abs = storage.taskPath(cwd, indexPath); } catch { return undefined; }
	if (progressCache.has(abs)) return progressCache.get(abs);
	let result: string | undefined;
	try {
		const text = readFileSync(abs, "utf8");
		let inTarget = false;
		let done = 0;
		let total = 0;
		for (const line of text.split("\n")) {
			const heading = /^##\s+(.+?)\s*$/.exec(line);
			if (heading) {
				inTarget = heading[1].toLowerCase() === "target";
				continue;
			}
			if (!inTarget) continue;
			const cb = CHECKBOX.exec(line);
			if (!cb) continue;
			total++;
			if (cb[1].toLowerCase() === "x") done++;
		}
		if (total > 0) result = `${done}/${total}`;
	} catch {
		result = undefined;
	}
	progressCache.set(abs, result);
	return result;
}

/** True when the task list is considered empty (no rows at all). */
function isEmpty(rows: TaskRow[]): boolean {
	return rows.length === 0;
}

/**
 * Count active tasks for the heading ratio. Completed, Paused, Cancelled, aborted, and
 * unknown records are excluded so paused or abandoned history does not inflate
 * the "active" number.
 */
function countActive(rows: TaskRow[]): number {
	return rows.filter(
		(row) => !["completed", "paused", "cancelled", "unknown", "aborted"].includes(row.status),
	).length;
}

const STATUS_RANK: Record<Status, number> = {
	in_progress: 0,
	in_review: 1,
	pending: 2,
	blocked: 3,
	paused: 4,
	cancelled: 5,
	aborted: 6,
	completed: 7,
	unknown: 8,
};

function taskIdForRow(row: TaskRow): string | undefined {
	return CANONICAL_TASK_PATH.exec(row.path)?.[1];
}

function renderTaskTitle(row: TaskRow, cwd: string, linkTitles: boolean): string {
	return linkTitles && taskIdForRow(row)
		? hyperlink(row.title, pathToFileURL(join(cwd, storage.layout(cwd).root, row.path)).href)
		: row.title;
}

/** Add progress, sort active-first, and format one tree section. */
function renderTaskLines(rows: TaskRow[], cwd: string, linkTitles: boolean): string[] {
	const visible = rows
		.map((row, index) => ({ row: { ...row, progress: loadProgress(cwd, row.path) }, index }))
		.sort((a, b) => STATUS_RANK[a.row.status] - STATUS_RANK[b.row.status] || a.index - b.index)
		.map((entry) => entry.row);

	return visible.map((row, index) => {
		const prefix = index === visible.length - 1 ? "└─" : "├─";
		const tail = row.progress ? ` (${row.progress})` : "";
		return `${prefix} ${GLYPH[row.status]}${tail} ${renderTaskTitle(row, cwd, linkTitles)}`;
	});
}

/**
 * Render at most `RECENT_LIMIT` tasks. With a valid session focus, reserve the
 * first section for it and fill the remaining slots from the newest workspace
 * tasks. A stale focus falls back to the normal shared list.
 */
function renderRows(rows: TaskRow[], cwd: string, linkTitles = false, focusedTaskId?: string): string[] {
	if (isEmpty(rows)) return [];

	const focused = focusedTaskId
		? rows.find((row) => taskIdForRow(row) === focusedTaskId)
		: undefined;
	if (!focused) {
		return [renderIndexHeading("📋 Tasks", cwd, "tasks.md", linkTitles), ...renderTaskLines(rows.slice(0, RECENT_LIMIT), cwd, linkTitles)];
	}

	const workspace = rows
		.filter((row) => row !== focused)
		.slice(0, RECENT_LIMIT - 1);
	const out = ["📋 This Session", ...renderTaskLines([focused], cwd, linkTitles)];
	if (workspace.length > 0) {
		out.push(renderIndexHeading("📁 Workspace", cwd, "tasks.md", linkTitles), ...renderTaskLines(workspace, cwd, linkTitles));
	}
	return out;
}

function panelError(error: unknown): string {
	const detail = String(error).replace(/[\x00-\x1f\x7f-\x9f]/g, " ").slice(0, 500);
	return `⚠ Task panel unavailable: ${detail}`;
}

class TaskWidget extends Container {
	private readonly requestRender: () => void;

	private topicRows: TopicRow[];
	private readonly theme: Theme;
	private readonly cwd: string;

	constructor(lines: string[], topicRows: TopicRow[], theme: Theme, cwd: string, requestRender: () => void) {
		super();
		this.requestRender = requestRender;
		this.topicRows = topicRows;
		this.theme = theme;
		this.cwd = cwd;
		for (const line of lines) this.addChild(new Text(line, 1, 0));
	}

	setLines(lines: string[], topicRows: TopicRow[]): void {
		this.clear();
		this.topicRows = topicRows;
		for (const line of lines) this.addChild(new Text(line, 1, 0));
		this.requestRender();
	}

	render(width: number): string[] {
		try {
			// Storage may change after refresh and before the TUI paints this widget.
			storage.layout(this.cwd);
			return this.renderContents(width);
		} catch (error) {
			// Do not mutate the UI or request another render from this error boundary.
			return [truncateToWidth(panelError(error), Math.max(0, width), "")];
		}
	}

	private renderContents(width: number): string[] {
		if (this.topicRows.length === 0) return width > 2 ? super.render(width).map((line) => truncateToWidth(line, width, "")) : [""];
		const topicLines = renderTopicLines(this.topicRows, getCapabilities().hyperlinks, this.theme, this.cwd);
		// No vertical breakpoint: even tiny terminals keep separate column budgets.
		const gap = width >= 3 ? "   " : "";
		const available = Math.max(0, width - gap.length);
		const leftWidth = Math.ceil(available * 0.6);
		const rightWidth = available - leftWidth;
		const left = leftWidth > 2 ? super.render(leftWidth) : [""];
		return Array.from({ length: Math.max(left.length, topicLines.length) }, (_, index) => {
			const a = truncateToWidth(left[index] ?? "", leftWidth, "");
			const b = truncateToWidth(topicLines[index] ?? "", rightWidth, "");
			return `${a}${" ".repeat(Math.max(0, leftWidth - visibleWidth(a)))}${gap}${b}`;
		});
	}
}

interface RefreshState {
	widget?: TaskWidget;
	focusedTaskId?: string;
	publish?: (content: PanelContent) => void;
}

function setTaskSection(ctx: RefreshCtx, state: RefreshState, content: PanelContent): void {
	if (state.publish) state.publish(content);
	else ctx.ui.setWidget(WIDGET_KEY, content as Parameters<ExtensionUIContext["setWidget"]>[1], { placement: "aboveEditor" });
}

/**
 * Refresh the widget for `ctx`. TUI sessions register one custom component and
 * update it in place so Pi's insertion-ordered widget map keeps its position.
 */
function refresh(ctx: RefreshCtx, state: RefreshState): void {
	if (!ctx.hasUI) return;
	try {
		refreshWidget(ctx, state);
	} catch (error) {
		progressCache.clear();
		state.widget = undefined;
		const message = panelError(error);
		try {
			setTaskSection(ctx, state, [message]);
		} catch {
			// A failed UI update must not escape the standalone interval callback.
			console.error(message);
		}
	}
}

function refreshWidget(ctx: RefreshCtx, state: RefreshState): void {
	storage.layout(ctx.cwd);
	invalidateProgressCache(ctx.cwd);
	const rows = renderRows(
		loadTasks(ctx.cwd),
		ctx.cwd,
		ctx.mode === "tui" && getCapabilities().hyperlinks,
		ctx.mode === "tui" ? state.focusedTaskId : undefined,
	);

	if (ctx.mode !== "tui") {
		setTaskSection(ctx, state, rows.length > 0 ? rows : undefined);
		return;
	}
	const topicRows = loadTopicRows(ctx.cwd, state.focusedTaskId);
	if (rows.length === 0 && topicRows.length === 0) {
		state.widget = undefined;
		setTaskSection(ctx, state, undefined);
		return;
	}
	if (state.widget) {
		state.widget.setLines(rows, topicRows);
		return;
	}
	setTaskSection(ctx, state,
		(tui, theme) => {
			const widget = new TaskWidget(rows, topicRows, theme, ctx.cwd, () => tui.requestRender());
			state.widget = widget;
			return widget;
		},
	);
}

// Re-declare the slice of ExtensionUIContext we use, to avoid importing the
// full type (keeps the file decoupled and the compile gate cheap).
interface ExtensionUIContext {
	setWidget(
		key: string,
		content: string[] | ((tui: TUI, theme: Theme) => TaskWidget) | undefined,
		options?: { placement?: "aboveEditor" | "belowEditor" },
	): void;
	notify(message: string, type?: "info" | "warning" | "error"): void;
}

/** Minimal ctx shape refresh() needs. Matches ExtensionContext fields. */
interface RefreshCtx {
	ui: ExtensionUIContext;
	cwd: string;
	hasUI: boolean;
	mode: "tui" | "rpc" | "json" | "print";
}

interface FocusEntryData {
	taskId: string | null;
}

/** Read the latest focus entry on the active session branch. */
function restoreFocusedTask(entries: readonly unknown[]): string | undefined {
	for (let index = entries.length - 1; index >= 0; index--) {
		const entry = entries[index] as { type?: unknown; customType?: unknown; data?: unknown };
		if (entry.type !== "custom" || entry.customType !== FOCUS_ENTRY_TYPE) continue;
		const taskId = (entry.data as { taskId?: unknown } | undefined)?.taskId;
		return typeof taskId === "string" && TASK_ID.test(taskId) ? taskId : undefined;
	}
	return undefined;
}

export default function cslTaskOverlay(pi: ExtensionAPI): void {
	let refreshTimer: ReturnType<typeof setInterval> | undefined;
	const refreshState: RefreshState = { publish: content => pi.events.emit(PANEL_SECTION_EVENT, { id: "tasks", content }) };
	let lastContext: RefreshCtx | undefined;
	const unsubscribePanel = pi.events.on(PANEL_READY_EVENT, () => {
		refreshState.widget = undefined;
		if (lastContext) refresh(lastContext, refreshState);
	});

	const stopRefreshTimer = () => {
		if (!refreshTimer) return;
		clearInterval(refreshTimer);
		refreshTimer = undefined;
	};

	const setFocusedTask = (taskId: string | undefined, ctx: RefreshCtx) => {
		refreshState.focusedTaskId = taskId;
		pi.appendEntry<FocusEntryData>(FOCUS_ENTRY_TYPE, { taskId: taskId ?? null });
		refresh(ctx, refreshState);
	};

	pi.registerTool({
		name: "task_focus",
		label: "Task Focus",
		description: "Associate this Pi session with one canonical workspace task, or report the current focus when taskId is omitted.",
		promptSnippet: "Focus this Pi session on a canonical task.",
		promptGuidelines: [
			"After task, task-plan, or task-queue creates, resumes, reopens, or activates a canonical task for this session, call task_focus with that task ID.",
			"Call task_focus without arguments to fetch the task ID this session currently focuses.",
		],
		parameters: {
			type: "object",
			properties: {
				taskId: {
					type: "string",
					description: "Canonical task ID without the .md suffix; omit to read the current focus",
					pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
				},
			},
		},
		async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
			if (!params.taskId) {
				// Live mirror first: appendEntry may not be reflected on the branch yet.
				const current = refreshState.focusedTaskId ?? restoreFocusedTask(ctx.sessionManager.getBranch());
				return {
					content: [{ type: "text", text: `${current ? `Focused task: ${current}` : "No focused task in this session."}\nTask storage schema: csl-task-storage/v1` }],
					details: { taskId: current ?? null, storageRoot: storage.taskPath(ctx.cwd), storageSchema: "csl-task-storage/v1" },
				};
			}
			if (typeof params.taskId !== "string") throw new Error("taskId must be a string");
			const taskId = params.taskId.trim();
			if (!TASK_ID.test(taskId) || !loadTasks(ctx.cwd).some((row) => taskId === taskIdForRow(row))) {
				throw new Error(`Canonical task not found: ${taskId}`);
			}
			setFocusedTask(taskId, ctx as RefreshCtx);
			return {
				content: [{ type: "text", text: `Focused this session on task: ${taskId}\nTask storage schema: csl-task-storage/v1` }],
				details: { taskId, storageRoot: storage.taskPath(ctx.cwd), storageSchema: "csl-task-storage/v1" },
			};
		},
	});

	pi.on("session_start", async (_event, ctx) => {
		stopRefreshTimer();
		refreshState.widget = undefined;
		refreshState.focusedTaskId = restoreFocusedTask(ctx.sessionManager.getBranch());
		if (!ctx.hasUI) return;

		const refreshCtx = ctx as RefreshCtx;
		lastContext = refreshCtx;
		refresh(refreshCtx, refreshState);
		refreshTimer = setInterval(() => refresh(refreshCtx, refreshState), REFRESH_INTERVAL_MS);
		refreshTimer.unref?.();
	});

	pi.on("session_tree", async (_event, ctx) => {
		refreshState.focusedTaskId = restoreFocusedTask(ctx.sessionManager.getBranch());
		refresh(ctx as RefreshCtx, refreshState);
	});

	pi.on("session_shutdown", () => {
		stopRefreshTimer();
		unsubscribePanel();
		pi.events.emit(PANEL_SECTION_EVENT, { id: "tasks", content: undefined });
		lastContext = undefined;
	});

	pi.registerCommand("task-focus", {
		description: "Focus this session on a task ID, or clear the current focus.",
		handler: async (args, ctx) => {
			const taskId = args.trim();
			if (taskId === "clear") {
				setFocusedTask(undefined, ctx as RefreshCtx);
				ctx.ui.notify("Cleared this session's task focus.", "info");
				return;
			}
			if (!TASK_ID.test(taskId)) {
				ctx.ui.notify("Usage: /task-focus <task-id|clear>", "warning");
				return;
			}
			if (!loadTasks(ctx.cwd).some((row) => taskId === taskIdForRow(row))) {
				ctx.ui.notify(`Canonical task not found: ${taskId}`, "warning");
				return;
			}
			setFocusedTask(taskId, ctx as RefreshCtx);
			ctx.ui.notify(`Focused this session on task: ${taskId}`, "info");
		},
	});

	pi.registerCommand("tasks", {
		description: "Print the 20 most recent workspace tasks grouped by status.",
		handler: async (_args, ctx) => {
			const rows = loadTasks(ctx.cwd).slice(0, TASKS_COMMAND_LIMIT);
			if (rows.length === 0) {
				ctx.ui.notify("No tasks in the active Task index.", "info");
				return;
			}
			const lines = formatGrouped(rows, ctx.cwd, ctx.mode === "tui" && getCapabilities().hyperlinks);
			ctx.ui.notify(lines.join("\n"), "info");
			// Also refresh the widget so the printed list and overlay stay in sync.
			refresh(ctx as RefreshCtx, refreshState);
		},
	});
}

/** Group the already-limited rows for the `/tasks` command output. */
function formatGrouped(rows: TaskRow[], cwd: string, linkTitles = false): string[] {
	const groups: Record<Status, TaskRow[]> = {
		in_progress: [],
		in_review: [],
		pending: [],
		blocked: [],
		paused: [],
		cancelled: [],
		aborted: [],
		completed: [],
		unknown: [],
	};
	for (const row of rows) groups[row.status].push(row);

	const out: string[] = [];
	const counts = `${countActive(rows)}/${rows.length} active · ${groups.completed.length} completed`;
	out.push(counts);

	const sectionTitle: Record<Status, string> = {
		in_progress: "In Progress",
		in_review: "In Review",
		pending: "Pending",
		blocked: "Blocked",
		paused: "Paused",
		cancelled: "Cancelled",
		aborted: "Aborted",
		completed: "Completed",
		unknown: "Untriaged",
	};
	const order: Status[] = ["in_progress", "in_review", "pending", "blocked", "paused", "cancelled", "aborted", "completed", "unknown"];
	for (const status of order) {
		const group = groups[status];
		if (group.length === 0) continue;
		out.push(`── ${sectionTitle[status]} ──`);
		for (const row of group) {
			const progress = loadProgress(cwd, row.path);
			const tail = progress ? ` (${progress})` : "";
			out.push(`  ${GLYPH[status]}${tail} ${renderTaskTitle(row, cwd, linkTitles)}`);
		}
	}
	return out;
}

// ponytail: no test framework — one runnable self-check that fails if parsing
// or overflow drifts. Run with: node pi/extensions/csl-task-overlay.ts --check
if (process.argv.includes("--check")) {
	const check = () => {
		const sample = [
			"- [Active task](tasks/a.md) — In Progress (2026-07-26 12:00)",
			"- [Done](tasks/b.md) — Completed (2026-07-25 10:00)",
			"- [Legacy](tasks/c.md) — 已完成（2026-07-21）",
			"- [Untriaged](tasks/d.md) — 未标注",
			"- not a task line",
			"",
		].join("\n");
		// Inline re-parse via the same regex to avoid exporting loadTasks.
		const rows: TaskRow[] = [];
		for (const line of sample.split("\n")) {
			const m = INDEX_LINE.exec(line);
			if (!m) continue;
			rows.push({ title: m[1].trim(), path: m[2].trim(), status: parseStatus(m[3]) });
		}
		const assert = (cond: boolean, msg: string) => {
			if (!cond) {
				console.error(`FAIL: ${msg}`);
				process.exit(1);
			}
		};
		assert(rows.length === 4, `expected 4 rows, got ${rows.length}`);
		assert(rows[0].status === "in_progress", `row0 status ${rows[0].status}`);
		assert(rows[1].status === "completed", `row1 status ${rows[1].status}`);
		assert(rows[2].status === "completed", `legacy 已完成 should map to completed, got ${rows[2].status}`);
		assert(rows[3].status === "unknown", `未标注 should map to unknown, got ${rows[3].status}`);
		// Aborted + deprecated alias.
		assert(parseStatus("Aborted (2026-07-26 16:30)") === "aborted", "Aborted should map to aborted");
		assert(parseStatus("Deprecated (2026-07-26 16:30)") === "aborted", "Deprecated should alias to aborted");
		const rendered = renderRows(rows, "/nonexistent-cwd");
		assert(rendered[0] === "📋 Tasks", `heading mismatch: ${rendered[0]}`);
		assert(rendered.length === 5, `expected heading + 4 rows, got ${rendered.length}`);
		// Recent limit: 30 tasks render heading + RECENT_LIMIT rows only.
		const many: TaskRow[] = Array.from({ length: 30 }, (_, i) => ({
			title: `t${i}`,
			path: `tasks/t${i}.md`,
			status: i < 5 ? ("in_progress" as Status) : ("completed" as Status),
		}));
		const manyRendered = renderRows(many, "/nonexistent-cwd");
		assert(manyRendered.length === RECENT_LIMIT + 1, `recent should cap at ${RECENT_LIMIT} rows + heading, got ${manyRendered.length}`);
		const commandRows = many.slice(0, TASKS_COMMAND_LIMIT);
		const commandRendered = formatGrouped(commandRows, "/nonexistent-cwd");
		assert(commandRendered.some((line) => line.includes("t19")), "task 20 should remain visible");
		assert(!commandRendered.some((line) => line.includes("t20")), "task 21 should be hidden");
		const linkedCommand = formatGrouped(commandRows, "/workspace root", true);
		const taskUrl = pathToFileURL(join("/workspace root", "tasks", "tasks/t0.md")).href;
		assert(linkedCommand.some((line) => line.includes(`\x1b]8;;${taskUrl}\x1b\\t0`)), "canonical title should link to its file URL");
		assert(!commandRendered.some((line) => line.includes("\x1b]8;;")), "plain fallback should not contain OSC 8");
		const nonCanonical = formatGrouped([{ title: "other", path: "other.md", status: "pending" }], "/workspace root", true);
		assert(!nonCanonical.some((line) => line.includes("\x1b]8;;")), "non-canonical title should remain plain");
		console.log(`OK — parsed ${rows.length}; widget ${manyRendered.length}; command capped at ${TASKS_COMMAND_LIMIT}; links verified`);
	};
	check();
}
