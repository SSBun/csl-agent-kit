import { copyToClipboard, getMarkdownTheme, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { stripVTControlCharacters } from "node:util";
import { PanelSelection, copyRecord, copyRow, copySection } from "./task-copy.ts";
import { Markdown, matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { PlanView } from "./task-plan-view.ts";
import { running, statusBadge } from "./task-dag.ts";
import type { ProgressPage, Section } from "./task-detail.ts";
import { WorkflowView } from "./task-workflow.ts";
import { columns } from "./workspace-preview.ts";

import type { ResourceAction } from "./proposal-resource.ts";
import { MEMORY_TAB, memoryPage, memoryStats, type MemoryAction, type MemoryDecision } from "./memory-permission.ts";
import { SOP_TAB, sopPage, sopStats, type SopRowMeta } from "./sop-browser.ts";
export type BrowseRow = { groupHeading?: string; startTime?: string; proposalId?: string; memory?: MemoryAction; resource?: ResourceAction; historical?: boolean; title: string; key: string; status: string; detail: () => string; sections?: () => Section[]; sop?: SopRowMeta };
import { panelText } from "./panel-text.ts";
const labels = ["Workspace", "Proposals", "Artifacts", "Memory", "SOPs"];
const clean = (text: string) => text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, " ");

export async function browseTasks(ctx: ExtensionContext, pages: BrowseRow[][], tab: number, initialKey?: string, clipboard = copyToClipboard, onProposalOpen?: (key: string) => void, onMemoryDecision?: (decision: MemoryDecision) => Promise<void>, destination?: { section: "Plan" | "Review"; node?: string }) {
	let fullscreen = false;
	let timer: ReturnType<typeof setInterval> | undefined;
	let poll: ReturnType<typeof setInterval> | undefined;
	function stop() { clearInterval(timer); clearInterval(poll); timer = poll = undefined; }
	const decision = await ctx.ui.custom<MemoryDecision | undefined>((tui, theme, keys, done) => {
		let stats: ReturnType<typeof memoryStats> | undefined;
		let globalScope = false;
		let memoryTabs: { left: number; right: number; globalScope: boolean }[] = [];
		let memory: ReturnType<typeof memoryPage> | undefined;
		let statsSop: ReturnType<typeof sopStats> | undefined;
		let sopGlobal = false;
		let sopTabs: { left: number; right: number; globalScope: boolean }[] = [];
		let sop: ReturnType<typeof sopPage> | undefined;
		let sopAllRows: BrowseRow[] = [];
		let sopQuery = "";
		let sopFilterMode = false;
		let sopTop = 0;
		let groupTop = 0;
		let groupHits: (number | string)[] = [];
		let sopHits: (number | undefined)[] = [];
		function applySopFilter() {
			const query = sopQuery.trim().toLowerCase();
			pages[SOP_TAB] = query
				? sopAllRows.filter(row => (row.sop?.search ?? row.title).toLowerCase().includes(query))
				: sopAllRows;
		}
		function switchTab(next: number) {
			tab = next;
			if (tab === MEMORY_TAB) {
				stats = memoryStats(ctx);
				memory = memoryPage(ctx, globalScope);
				pages[tab] = memory.rows;
			}
			if (tab === SOP_TAB) {
				statsSop = sopStats(ctx);
				sop = sopPage(ctx, sopGlobal);
				sopAllRows = sop.rows;
				applySopFilter();
			}
		}
		switchTab(tab);
		const selection = new PanelSelection();
		let frame = 0, notice = "", visible: string[] = [], lineIndex = 0;
		let unavailable = false, copying = false;
		function animate(active: boolean) {
			const live = detail && !progressArchive && sections[section]?.live;
			if (!live) { clearInterval(poll); poll = undefined; }
			else if (!poll) {
				poll = setInterval(refresh, 3000);
				poll.unref();
			}
			if (!active) { clearInterval(timer); timer = undefined; return; }
			if (!timer) {
				timer = setInterval(() => { frame++; tui.requestRender(); }, 110);
				timer.unref();
			}
		}
		fullscreen = "mode" in tui && tui.mode === "fullscreen";
		const starts = pages.map(() => 0);
		const positions = pages.map(() => 0);
		let otherPosition = 0, otherStart = 0;
		function showMemoryScope(next: boolean) {
			if (next === globalScope) return;
			globalScope = next;
			[positions[tab], otherPosition] = [otherPosition, positions[tab]];
			[starts[tab], otherStart] = [otherStart, starts[tab]];
			switchTab(MEMORY_TAB);
		}
		function showSopScope(next: boolean) {
			if (next === sopGlobal) return;
			sopGlobal = next;
			sopQuery = "";
			sopFilterMode = false;
			positions[SOP_TAB] = 0;
			starts[SOP_TAB] = 0;
			sopTop = 0;
			switchTab(SOP_TAB);
		}
		let box = { x: 0, y: 0, width: 0, height: 0, inset: 0, body: 0 };
		const t = panelText();
		let tabsAt: { left: number; right: number; tab: number }[] = [];
		let revealTask = false;
		let taskHits: (number | undefined)[] = [];
		let clicked: BrowseRow | undefined;
		let detail: Markdown | undefined;
		let offset = 0, limit = 0, size = 1;
		let sections: Section[] = [], section = 0, linkIndex = 0;
		let verificationJump = false;
		let workflow = new WorkflowView();
		let staleView = false;
		const trail: { tab: number; index: number; section: string; offset: number; linkIndex: number; workflow: WorkflowView; plan: PlanView; local?: boolean }[] = [];
		let preview: { sections: Section[]; section: number; offset: number; index: number; item: ResourceAction } | undefined;
		let resourceFooter = "";
		let expanded = false, summaryOffset = 0;
		let progressArchive: { pages: (ProgressPage & { offset: number })[]; index: number; returnOffset: number } | undefined;
		function openProgress(read: NonNullable<Section["progressPage"]>) {
			try {
				progressArchive = { pages: [{ ...read(), offset: 0 }], index: 0, returnOffset: offset };
				selectSection(section);
			} catch { notice = "Progress history unavailable · Press C to retry"; }
		}
		function pageProgress(delta: number) {
			const archive = progressArchive!;
			const next = archive.index + delta;
			if (next < 0) return;
			const current = archive.pages[archive.index];
			if (next === archive.pages.length) {
				if (current.nextBefore === null) return;
				try { archive.pages.push({ ...sections[section].progressPage!(current.nextBefore), offset: 0 }); }
				catch { notice = "Progress page unavailable · Try again"; return; }
			}
			current.offset = offset;
			archive.index = next;
			selectSection(section);
			offset = archive.pages[next].offset;
		}
		function closeProgress() {
			const back = progressArchive!.returnOffset;
			progressArchive = undefined;
			selectSection(section);
			offset = back;
		}
		let files: { sections: Section[]; section: number; offset: number; linkIndex: number } | undefined;
		function closeFiles() {
			if (!files) return;
			const back = files;
			files = undefined;
			sections = back.sections;
			selectSection(back.section);
			offset = back.offset;
			linkIndex = back.linkIndex;
		}
		function selectedResource() {
			const resource = pages[tab][positions[tab]]?.resource;
			if (resource) return resource;
			return preview ? preview.item : detail && sections[section]?.resources?.[linkIndex];
		}
		function previewResource(item = selectedResource()) {
			if (pages[tab][positions[tab]]?.resource) {
				if (!detail) openRow(pages[tab][positions[tab]]);
				return;
			}
			if (!item || preview) return;
			try {
				const body = item.preview();
				preview = { sections, section, offset, index: linkIndex, item };
				sections = [{ name: `Preview · ${item.label}`, body }];
				selectSection(0);
			} catch { notice = "Preview unavailable · Check the resource path and access"; }
		}
		function closePreview() {
			if (!preview) return;
			const back = preview;
			preview = undefined;
			sections = back.sections;
			selectSection(back.section);
			offset = back.offset;
			linkIndex = back.index;
		}
		async function openResource() {
			const item = selectedResource();
			if (!item) return;
			try { await item.open(); }
			catch { if (selectedResource() === item) { notice = "Open failed · Check the file and default app"; tui.requestRender(); } }
		}
		function links() { return sections[section]?.links ?? []; }
		function follow(link = links()[linkIndex]) {
			if (!link) return;
			const index = pages[link.tab].findIndex(row => row.key === link.key);
			if (index < 0) { notice = "Record unavailable in this filter"; return; }
			trail.push({ tab, index: positions[tab], section: sections[section].name, offset, linkIndex, workflow, plan });
			tab = link.tab;
			positions[tab] = index;
			openRow(pages[tab][index]);
		}
		let plan = new PlanView();
		function overviewOpen() {
			const target = workflow.action;
			if (!target) return workflow.toggle();
			if ("tab" in target) return follow(target);
			if ("file" in target) {
				const item = sections.find(s => s.artifacts)?.artifacts?.[target.file];
				if (item) return previewResource(item);
				return workflow.toggle();
			}
			const index = sections.findIndex(s => s.name === target.section);
			if (index < 0) return workflow.toggle();
			trail.push({ tab, index: positions[tab], section: sections[section].name, offset, linkIndex, workflow, plan, local: true });
			changeSection(index);
			if (target.section === "Plan" && target.node) plan.focusNode(target.node);
			if (target.section === "Results" && target.verification) verificationJump = true;
		}
		function changeSection(index: number) {
			progressArchive = undefined;
			expanded = false;
			verificationJump = false;
			selectSection(index);
			if (sections[section]?.workflow && trail.at(-1)?.local) trail.pop();
		}
		function selectSection(index: number) {
			lineIndex = 0;
			revealTask = false;
			linkIndex = 0;
			section = (index + sections.length) % sections.length;
			const current = sections[section];
			taskHits = [];
			const body = progressArchive?.pages[progressArchive.index].body ?? ((expanded && current.expanded) || current.body);
			const source = clean(body.replace(/\r\n?/g, "\n").replaceAll("\t", "    "));
			detail = new Markdown(source, 0, 0, getMarkdownTheme());
			offset = 0;
			clicked = undefined;
		}
		let opened: BrowseRow | undefined;
		function refresh() {
			if (selection.held || progressArchive) return;
			if (detail && sections[section]?.live && opened) {
				const scroll = offset;
				const linkKey = links()[linkIndex]?.key;
				const name = sections[section].name;
				try {
					const fresh = opened.sections?.();
					if (fresh) {
						sections = fresh;
						selectSection(Math.max(0, sections.findIndex(s => s.name === name)));
						linkIndex = Math.max(0, links().findIndex(l => l.key === linkKey));
						staleView = false;
					}
				} catch { staleView = true; }
				offset = scroll;
			}
			tui.requestRender();
		}
		function openRow(row: BrowseRow) {
			progressArchive = undefined;
			expanded = false;
			workflow = new WorkflowView();
			plan = new PlanView();
			staleView = false;
			verificationJump = false;
			opened = row;
			unavailable = false;
			try { sections = row.sections?.() ?? [{ name: row.title, body: row.detail() }]; }
			catch { unavailable = true; sections = [{ name: row.title, body: "Record unavailable" }]; }
			selectSection(Math.max(0, sections.findIndex(s => s.initial)));
			if (tab === 1 && !unavailable) onProposalOpen?.(row.key);
		}
		async function copy(mode: "selection" | "line" | "tab" | "record") {
			if (copying) return;
			copying = true;
			try {
				const rows = pages[tab];
				const row = rows[positions[tab]];
				let value = "";
				if (mode === "selection") value = selection.text();
				else if (detail && unavailable) throw new Error("Unavailable");
				else if (mode === "record") {
					if (detail) value = copyRecord(files?.sections ?? preview?.sections ?? sections);
					else if (row) value = row.sections ? copyRecord(row.sections()) : row.detail();
				} else if (mode === "tab") {
					value = detail ? progressArchive?.pages[progressArchive.index].body ?? copySection(sections[section]) : rows.map(copyRow).join("\n");
				} else if (detail) value = visible.slice(lineIndex).find(s => stripVTControlCharacters(s).trim()) ?? "";
				else if (row) value = copyRow(row);
				value = stripVTControlCharacters(value);
				if (mode === "selection" || (detail && mode === "line")) {
					if (!detail) value = value.replace(/^› /gm, "  ");
					if (detail && sections[section].execution) value = value.replace(/^[› ] [ │]*[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/gm, s => s.slice(0, -1) + "▶");
					if (!detail || sections[section].execution) value = value.replace(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏](?= (?:in progress|running)|$)/gm, "▶");
				}
				if (!value.trim()) notice = mode === "selection" ? "Drag to select text first" : "Nothing to copy";
				else {
					await clipboard(value);
					notice = `Copied ${mode === "record" ? "Markdown" : mode}`;
				}
			} catch { notice = "Copy failed · Check clipboard access or record"; }
			finally { copying = false; tui.requestRender(); }
		}
		// A direct link starts at the detail. Only a visited list belongs in the back stack.
		const initialIndex = initialKey ? pages[tab].findIndex(row => row.key === initialKey) : -1;
		const detailIsRoot = initialIndex >= 0;
		if (detailIsRoot) {
			positions[tab] = initialIndex;
			openRow(pages[tab][initialIndex]);
			const index = sections.findIndex(s => s.name === destination?.section);
			if (index >= 0) {
				changeSection(index);
				if (destination?.node) plan.focusNode(destination.node);
			}
		}
		return {
			dispose: stop,
			invalidate() { plan.invalidate(); detail?.invalidate(); },
			handleMouse(event: { type: string; button: string; x: number; y: number; wheelDelta?: number; clickCount?: number }) {
				const x = event.x - box.x, y = event.y - box.y;
				const inside = x >= 0 && x < box.width && y >= 0 && y < box.height;
				const col = x - box.inset, line = y - box.body;
				if (event.type === "press" && event.button === "left") {
					notice = "";
					selection.press(col, line);
				} else if (event.type === "drag" || event.type === "release") {
					selection.move(col, line, event.type === "release");
					if (selection.active) clicked = undefined;
				} else if (event.type === "wheel" && inside) {
					selection.clear(); notice = ""; lineIndex = 0;
					clicked = undefined;
					const delta = event.wheelDelta ?? 0;
					if (detail && sections[section].workflow) workflow.move(delta);
					else if (detail && sections[section].execution) plan.move(delta);
					else if (detail) offset = Math.max(0, Math.min(limit, offset + delta));
					else if (tab === SOP_TAB || tab === 0) {
						positions[tab] = Math.max(0, Math.min(pages[tab].length - 1, positions[tab] + delta));
					} else {
						const start = Math.max(0, Math.min(pages[tab].length - size, starts[tab] + delta));
						starts[tab] = start;
						positions[tab] = Math.max(start, Math.min(start + size - 1, positions[tab]));
					}
				} else if (event.type === "click" && event.button === "left") {
					if (selection.active && (taskHits[line] !== undefined || (detail && (sections[section].workflow || sections[section].execution)))) return;
					selection.clear(); notice = "";
					if (detail && sections[section].execution) plan.click(line);
					else if (detail && line >= 0 && line < visible.length) lineIndex = line;
					const previous = clicked;
					clicked = undefined;
					if (!inside) done(undefined);
					else if (detail && sections[section].workflow && line >= 0 && line < size && col >= 0 && x < box.width - box.inset) workflow.toggle(line);
					else if (resourceFooter && line === size && col >= 0 && col < visibleWidth(resourceFooter) && x < box.width - box.inset) {
						const openAt = visibleWidth(resourceFooter.split("[O]")[0]);
						if (col >= openAt && col < openAt + visibleWidth(`[O] ${t("Open")}`)) void openResource();
						else if (col < openAt - 3) {
							if (preview) closePreview();
							else if (detail && pages[tab][positions[tab]]?.resource) detail = undefined;
							else previewResource();
						}
					}
					else if (detail && col >= 0 && x < box.width - box.inset && taskHits[line] !== undefined) {
						linkIndex = taskHits[line]!;
						if (!sections[section].resources) follow();
						else if (event.clickCount === 2) previewResource();
					}
					else if (y === (box.inset ? 1 : 0)) {
						const target = tabsAt.find(t => x >= t.left && x < t.right);
						if (target && detail) changeSection(target.tab);
						else if (target) switchTab(target.tab);
					} else if (!detail && tab === MEMORY_TAB && y === box.body - 1 && memoryTabs.length) {
						const target = memoryTabs.find(item => col >= item.left && col < item.right);
						if (target) showMemoryScope(target.globalScope);
					} else if (!detail && tab === SOP_TAB && y === box.body - 1 && sopTabs.length) {
						const target = sopTabs.find(item => col >= item.left && col < item.right);
						if (target) showSopScope(target.globalScope);
					} else if (!detail && x >= box.inset && x < box.width - box.inset && y >= box.body && y < box.body + size) {
						const lineOffset = y - box.body;
						const hit = tab === SOP_TAB ? sopHits[lineOffset] : tab === 0 ? groupHits[lineOffset] : starts[tab] + lineOffset;
						const index = typeof hit === "number" ? hit : undefined;
						const row = index === undefined ? undefined : pages[tab][index];
						if (row && index !== undefined) {
							positions[tab] = index;
							clicked = row;
							if (tab === 0 || tab === MEMORY_TAB || tab === SOP_TAB || (event.clickCount === 2 && previous === row)) openRow(row);
						}
					}
				}
				return { handled: true, render: event.type !== "move" };
			},
			handleInput(data) {
				clicked = undefined;
				notice = "";
				if (!detail && tab === SOP_TAB) {
					if (sopFilterMode) {
						if (matchesKey(data, "enter")) sopFilterMode = false;
						else if (keys.matches(data, "tui.select.cancel")) {
							sopFilterMode = false;
							sopQuery = "";
							applySopFilter();
							positions[SOP_TAB] = 0; sopTop = 0;
						} else if (matchesKey(data, "backspace") || data === "\x7f" || data === "\b") {
							sopQuery = [...sopQuery].slice(0, -1).join("");
							applySopFilter();
							positions[SOP_TAB] = 0; sopTop = 0;
						} else if (data.length >= 1 && !data.startsWith("\x1b") && !/[\x00-\x1f\x7f]/.test(data)) {
							sopQuery += data;
							applySopFilter();
							positions[SOP_TAB] = 0; sopTop = 0;
						}
						tui.requestRender();
						return;
					}
					if (data === "/") {
						sopFilterMode = true;
						sopTop = 0;
						tui.requestRender();
						return;
					}
					if (sopQuery && keys.matches(data, "tui.select.cancel")) {
						sopQuery = "";
						applySopFilter();
						positions[SOP_TAB] = 0; sopTop = 0;
						tui.requestRender();
						return;
					}
				}
				if (data === "m" || data === "M" || matchesKey(data, "ctrl+shift+c")) return void copy("record");
				if (data === "Y" || matchesKey(data, "shift+y")) return void copy("tab");
				if (data === "y" || matchesKey(data, "y")) return void copy("line");
				if (matchesKey(data, "ctrl+c")) return void copy("selection");
				const action = detail && !unavailable && opened?.memory;
				if (action && matchesKey(data, "a")) return done({ ...action, choice: "approve" });
				if (action && action.item.state === "waiting" && matchesKey(data, "r")) return done({ ...action, choice: "reject" });
				if (action && matchesKey(data, "d")) { changeSection(section + 1); tui.requestRender(); return; }
				const hadSelection = selection.held;
				selection.clear(); lineIndex = 0;
				if (!detail && (tab === MEMORY_TAB || tab === SOP_TAB) && matchesKey(data, "k")) {
					if (tab === MEMORY_TAB) showMemoryScope(!globalScope);
					else showSopScope(!sopGlobal);
					tui.requestRender();
					return;
				}
				const backward = matchesKey(data, "shift+tab") || matchesKey(data, "ctrl+shift+tab") || data === "\x1b[1;2Z" || matchesKey(data, "left");
				const forward = matchesKey(data, "tab") || matchesKey(data, "ctrl+tab") || matchesKey(data, "right") || keys.matches(data, "tui.input.tab");
				const resources = detail && sections[section].resources;
				const monitor = detail && sections[section].workflow;
				const label = files && !preview ? files.sections[files.section].artifacts?.[linkIndex]?.reference : undefined;
				if (label && data === 'p') {
					void clipboard(label).then(() => { notice = 'Copied reference'; }, () => { notice = 'Copy failed'; }).finally(() => tui.requestRender());
					return;
				}
				const artifacts = detail && sections[section].artifacts;
				const readProgress = detail && sections[section].progressPage;
				if (detail && sections[section].execution && plan.key(data)) return tui.requestRender();
				if (detail && sections[section].execution && plan.child && data === "o") {
					follow({ tab: 0, key: plan.child });
					tui.requestRender();
					return;
				}
				if (readProgress && (data === "c" || data === "C")) {
					if (progressArchive) closeProgress();
					else openProgress(readProgress);
				} else if (progressArchive && (data === "[" || data === "]")) pageProgress(data === "[" ? -1 : 1);
				else if (artifacts?.length && (data === 'f' || data === 'F')) {
					files = { sections, section, offset, linkIndex };
					sections = [{ name: 'Deliverables', resources: artifacts, body: artifacts.map(r => r.label).join('\n') }];
					selectSection(0);
				} else if (detail && !progressArchive && sections[section].expanded && (data === 'd' || data === 'D')) {
					const link = linkIndex;
					if (!expanded) summaryOffset = offset;
					const start = detail.render(Math.max(2, box.width - 2 * box.inset)).length;
					expanded = !expanded;
					selectSection(section);
					offset = expanded ? start : summaryOffset;
					linkIndex = link;
				} else if (monitor && matchesKey(data, "enter")) overviewOpen();
				else if (monitor && data === " ") workflow.toggle();
				else if (monitor && (data === "e" || data === "c")) workflow.all(monitor, data === "e");
				else if (monitor && (data === "i" || data === "I")) workflow.fold();
				else if (monitor && data === "f") workflow.locate(monitor);
				else if (monitor && (data === "O" || matchesKey(data, "o") || matchesKey(data, "shift+o"))) follow();
				else if (selectedResource() && (matchesKey(data, "o") || data === "O" || matchesKey(data, "shift+o"))) void openResource();
				else if (resources?.length && matchesKey(data, "enter")) previewResource();
				else if (backward || forward) {
					if (preview) closePreview();
					closeFiles();
					const direction = backward ? -1 : 1;
					if (detail) changeSection(section + direction);
					else switchTab((tab + pages.length + direction) % pages.length);
				} else if (keys.matches(data, "tui.select.cancel")) {
					if (hadSelection) { tui.requestRender(); return; }
					if (preview) { closePreview(); tui.requestRender(); return; }
					if (files) { closeFiles(); tui.requestRender(); return; }
					if (progressArchive) { closeProgress(); tui.requestRender(); return; }
					const back = trail.pop();
					if (back) {
						tab = back.tab;
						positions[tab] = back.index;
						openRow(pages[tab][back.index]);
						workflow = back.workflow;
						plan = back.plan;
						selectSection(Math.max(0, sections.findIndex(s => s.name === back.section)));
						offset = back.offset;
						linkIndex = Math.min(back.linkIndex, Math.max(0, links().length - 1));
					} else if (!detail || detailIsRoot) return done(undefined);
					else detail = undefined;
				} else if (detail && links().length && (data === "[" || data === "]")) {
					revealTask = !!sections[section].taskGroups;
					linkIndex = (linkIndex + (data === "[" ? -1 : 1) + links().length) % links().length;
				} else if (detail && !progressArchive && matchesKey(data, "enter") && links().length) follow();
				else if (matchesKey(data, "enter") && !detail) {
					const row = pages[tab][positions[tab]];
					if (!row) return;
					openRow(row);
				} else {
					const up = matchesKey(data, "ctrl+p") || keys.matches(data, "tui.select.up");
					const down = matchesKey(data, "ctrl+n") || keys.matches(data, "tui.select.down");
					const pageSize = !detail && tab === 0 ? Math.max(1, groupHits.filter(hit => typeof hit === "number").length) : size;
					const step = up ? -1 : down ? 1 : matchesKey(data, "pageUp") ? -pageSize : matchesKey(data, "pageDown") ? pageSize : 0;
					if (detail && sections[section].execution && step) plan.move(step, !up && !down);
					else if (monitor && step) workflow.move(step);
					else if (resources?.length && step) {
						linkIndex = Math.max(0, Math.min(resources.length - 1, linkIndex + step));
						revealTask = true;
					} else if (detail && sections[section].taskGroups && links().length && (up || down)) {
						linkIndex = Math.max(0, Math.min(links().length - 1, linkIndex + step));
						revealTask = true;
					} else if (detail) offset = Math.max(0, Math.min(limit, offset + step));
					else {
						const rows = pages[tab];
						positions[tab] = Math.max(0, Math.min(rows.length - 1, positions[tab] + step));
					}
				}
				tui.requestRender();
			},
			render(screenWidth) {
				const outerWidth = fullscreen ? Math.max(1, Math.floor(screenWidth * .92)) : screenWidth;
				const height = Math.max(1, Math.min(tui.terminal.rows - 2, Math.floor(tui.terminal.rows * .85)));
				const framed = height >= 6 && outerWidth >= 10;
				const width = framed ? outerWidth - 4 : outerWidth;
				const border = (s: string) => theme.fg("border", s);
				const rows = pages[tab], index = positions[tab] = Math.min(positions[tab], Math.max(0, rows.length - 1));
				const accent = (s: string) => theme.fg("accent", theme.bold(s));
				box = { x: Math.floor((screenWidth - outerWidth) / 2), y: fullscreen ? Math.floor((tui.terminal.rows - height) / 2) : 0,
					width: outerWidth, height, inset: framed ? 2 : 0, body: framed ? 3 : height > 1 ? 1 : 0 };
				tabsAt = [];
				let left = box.inset;
				const counter = detail ? `${section + 1}/${sections.length}` : `${rows.length ? index + 1 : 0}/${rows.length}`;
				const compact = width < 40;
				const names = detail ? sections.map(s => opened?.sections ? t(s.name) : s.name) : (compact ? ["Work", "Props", "Files", "Mem", "SOP"] : labels).slice(0, pages.length).map(t);
				if (detail && sections.length > 1 && width < visibleWidth(names.join("  ")) + 4 + counter.length) {
					for (let i = 0; i < names.length; i++) if (i !== section) names[i] = names[i].slice(0, 2);
				}
				const showTabs = width >= visibleWidth(names.join("  ")) + 4 + counter.length;
				const tabs = names.map((label, i) => {
					const text = i === (detail ? section : tab) ? accent(`[${label}]`) : label;
					const right = left + visibleWidth(text);
					if (showTabs) tabsAt.push({ left, right, tab: i });
					left = right + 2;
					return text;
				}).join("  ");
				memoryTabs = [];
				sopTabs = [];
				const pinned: string[] = [];
				const capacity = height - (framed ? 5 : 2);
				if (tab === MEMORY_TAB && !detail && stats && memory && capacity > 1) {
					const metric = (label: string, value?: number | string) => theme.fg("muted", t(label)) + " " + accent(String(value ?? "—"));
					const dimensions = [metric("Shared database", stats.size), metric("Active memories", stats.total)];
					const scopes = [metric("Current project", stats.project), metric("User level", stats.user)];
					const full = [...dimensions, ...scopes].join("    ");
					const compactScopes = [metric("Project", stats.project), metric("Global", stats.user)];
					if (visibleWidth(full) <= width) pinned.push(full);
					else if (capacity >= 3 && visibleWidth(dimensions.join("   ")) <= width && visibleWidth(scopes.join("   ")) <= width) {
						pinned.push(dimensions.join("   "), scopes.join("   "));
					} else {
						const db = metric("DB", stats.size);
						const summary = `${db}  ${metric("Active memories", stats.total)}`;
						const database = visibleWidth(summary) <= width ? summary : db;
						const pair = compactScopes.join("  ");
						if (capacity >= 4 && visibleWidth(pair) > width) pinned.push(database, ...compactScopes);
						else if (capacity >= 3) pinned.push(database, pair);
						else pinned.push(`${pair}  ${db}`);
					}
					const state = metric("Worker", memory.state);
					const jobs = memory.jobs.map(([label, count]) => metric(label, count));
					const status = [state, ...jobs].join("   ");
					const runtime = globalScope ? [] : [status];
					if (!globalScope && visibleWidth(status) > width && capacity >= 5) {
						runtime.length = 0;
						for (const part of [state, ...jobs]) {
							const last = runtime.length - 1;
							if (last >= 0 && visibleWidth(`${runtime[last]}  ${part}`) <= width) runtime[last] += `  ${part}`;
							else runtime.push(part);
						}
					}
					const space = capacity - 2;
					pinned.splice(Math.max(0, space - runtime.length));
					pinned.push(...runtime.slice(0, space));
					let nav = "";
					for (const [i, label] of [t("Project"), t("Global")].entries()) {
						const left = visibleWidth(nav);
						nav += globalScope === Boolean(i) ? accent(`[${label}]`) : label;
						memoryTabs.push({ left, right: visibleWidth(nav), globalScope: Boolean(i) });
						nav += "  ";
					}
					nav += theme.fg("muted", t("K Switch"));
					pinned.push(nav + " " + border("─".repeat(Math.max(0, width - visibleWidth(nav) - 1))));
				}
				if (tab === SOP_TAB && !detail && statsSop && sop && capacity > 1) {
					const metric = (label: string, value?: number | string) => theme.fg("muted", t(label)) + " " + accent(String(value ?? "—"));
					const metrics = [metric("Project SOPs", statsSop.project), metric("Global SOPs", statsSop.global)];
					const info: string[] = [];
					const full = metrics.join("   ");
					if (visibleWidth(full) <= width) info.push(full);
					else {
						const lines = [metrics[0]];
						if (visibleWidth(`${lines[0]}   ${metrics[1]}`) <= width) lines[0] = `${lines[0]}   ${metrics[1]}`;
						else lines.push(metrics[1]);
						info.push(...lines);
					}
					if (sopQuery) {
						info.push(theme.fg("muted", t("Filter")) + " " + accent(`${rows.length}/${sopAllRows.length}`) + "  " + theme.fg("muted", clean(sopQuery)));
					}
					const room = Math.max(0, capacity - 1);
					pinned.push(...info.slice(0, room));
					let nav = "";
					for (const [i, label] of [t("Project"), t("Global")].entries()) {
						const left = visibleWidth(nav);
						nav += sopGlobal === Boolean(i) ? accent(`[${label}]`) : label;
						sopTabs.push({ left, right: visibleWidth(nav), globalScope: Boolean(i) });
						nav += "  ";
					}
					nav += theme.fg("muted", t("K Switch"));
					pinned.push(nav + " " + border("─".repeat(Math.max(0, width - visibleWidth(nav) - 1))));
				}
				box.body += pinned.length;
				size = Math.max(1, capacity - pinned.length);
				const start = Math.max(0, Math.min(rows.length - size, index, Math.max(starts[tab], index - size + 1)));
				starts[tab] = start;
				let content: string[];
				let active = false;
				taskHits = [];
				const resources = detail && sections[section].resources;
				const groups = resources?.length ? [{ name: "", rows: resources.map(item => item.label) }] : detail && sections[section].taskGroups;
				const monitor = detail && sections[section].workflow;
				const execution = detail && sections[section].execution;
				if (execution) {
					({ content, active, lineIndex } = plan.render(execution, sections[section].appendix ?? "", width, size, frame, theme));
				} else if (monitor) {
					const layout = workflow.render(monitor, width, size, frame, theme);
					({ content, offset, limit, lineIndex } = layout);
					active = monitor.live || running(monitor.task.status.replaceAll("_", " "));
				} else if (groups) {
					const lines: { text: string; index?: number }[] = [];
					let index = 0;
					for (const group of groups) {
						if (lines.length) lines.push({ text: "" });
						if (group.name) lines.push({ text: theme.bold(group.name) });
						if (!group.rows.length) lines.push({ text: "None" });
						for (const row of group.rows) {
							const parts = wrapTextWithAnsi(row, Math.max(2, width));
							for (const text of parts) lines.push({ index, text });
							index++;
						}
					}
					if (revealTask) {
						const first = lines.findIndex(row => row.index === linkIndex);
						let last = first;
						while (lines[last + 1]?.index === linkIndex) last++;
						if (first >= 0) offset = Math.min(first, Math.max(offset, last - size + 1));
						revealTask = false;
					}
					limit = Math.max(0, lines.length - size);
					offset = Math.min(offset, limit);
					content = lines.slice(offset, offset + size).map(row => {
						taskHits.push(row.index);
						return row.index === linkIndex ? accent(row.text) : row.text;
					});
				} else if (detail) {
					let lines: readonly string[];
					try {
						if (tab === MEMORY_TAB) lines = clean(sections[section].body).split("\n").flatMap(line => wrapTextWithAnsi(line, Math.max(2, width)));
						else if (tab === SOP_TAB) {
							const readingWidth = Math.min(width, 80);
							const rendered = detail.render(Math.max(2, readingWidth));
							const pad = " ".repeat(Math.max(0, Math.floor((width - readingWidth) / 2)));
							lines = rendered.map(line => pad + line);
						} else lines = detail.render(Math.max(2, width));
					}
					catch { lines = [theme.fg("error", "Unable to render Markdown")]; }
					limit = Math.max(0, lines.length - size);
					if (verificationJump) {
						const heading = lines.findLastIndex(line => /^(?:##\s*)?Verification$/.test(stripVTControlCharacters(line).trim()));
						if (heading >= 0) offset = heading;
						verificationJump = false;
					}
					offset = Math.min(offset, limit);
					content = lines.slice(offset, offset + size);
				} else if (tab === SOP_TAB && sop) {
					const model: { text: string; rowIndex?: number }[] = [];
					let lastGroup: string | undefined;
					const wide = width >= 76;
					const plainNames = sopAllRows.map(row => {
						const meta = row.sop;
						if (!meta) return clean(row.title);
						const badges = meta.badges.map(badge => t(badge)).join(" ");
						return clean(meta.name) + (badges ? ` ${badges}` : "");
					});
					const longest = plainNames.reduce((max, name) => Math.max(max, visibleWidth(name)), 0);
					const nameWidth = wide ? Math.max(14, Math.min(44, Math.floor(width * 0.55), longest)) : width;
					rows.forEach((row, i) => {
						const meta = row.sop;
						if (!meta) {
							model.push({ text: clean(row.title), rowIndex: i });
							return;
						}
						if (meta.group !== lastGroup) {
							if (lastGroup !== undefined) model.push({ text: "" });
							model.push({ text: theme.fg("accent", theme.bold(t(meta.group || "General"))) });
							lastGroup = meta.group;
						}
						const selected = i === index;
						const marker = selected ? accent("› ") : "  ";
						const namePlain = clean(meta.name);
						const badgePlain = meta.badges.length ? ` ${meta.badges.map(badge => t(badge)).join(" ")}` : "";
						const summary = clean(meta.summary).replaceAll("\n", " ");
						if (wide) {
							const nameStyled = (selected ? accent(namePlain) : theme.bold(namePlain)) + theme.fg("muted", badgePlain);
							const cell = nameStyled + " ".repeat(Math.max(0, nameWidth - visibleWidth(namePlain + badgePlain)));
							const summaryWidth = Math.max(4, width - 2 - nameWidth - 2);
							const summaryText = truncateToWidth(summary, summaryWidth);
							model.push({ text: marker + cell + "  " + theme.fg("muted", summaryText), rowIndex: i });
						} else {
							const first = truncateToWidth((selected ? accent(namePlain) : theme.bold(namePlain)) + theme.fg("muted", badgePlain), Math.max(2, width - 2));
							model.push({ text: marker + first, rowIndex: i });
							const summaryText = truncateToWidth(summary, Math.max(4, width - 4));
							model.push({ text: "    " + theme.fg("muted", summaryText), rowIndex: i });
						}
					});
					const rowLines = new Map<number, { first: number; last: number }>();
					model.forEach((line, i) => {
						if (line.rowIndex === undefined) return;
						const entry = rowLines.get(line.rowIndex);
						if (entry) entry.last = i;
						else rowLines.set(line.rowIndex, { first: i, last: i });
					});
					const selectedLines = rowLines.get(index);
					const maxTop = Math.max(0, model.length - size);
					if (selectedLines) {
						if (selectedLines.first < sopTop) sopTop = selectedLines.first;
						if (selectedLines.last >= sopTop + size) sopTop = selectedLines.last - size + 1;
					}
					sopTop = Math.max(0, Math.min(maxTop, sopTop));
					const window = model.slice(sopTop, sopTop + size);
					sopHits = window.map(line => line.rowIndex);
					content = window.map(line => line.text);
					if (!content.length) content.push(sopQuery ? t("No matches") : t(sop?.error ? "Unavailable" : "No SOPs."));
				} else {
					const lines: (number | string)[] = [];
					if (tab === 0) {
						let selectedLine = 0;
						rows.forEach((row, i) => {
							if (row.groupHeading && size > 1) lines.push(row.groupHeading);
							if (i === index) selectedLine = lines.length;
							lines.push(i);
						});
						const first = selectedLine - (size > 1 && rows[index]?.groupHeading ? 1 : 0);
						groupTop = Math.max(0, Math.min(lines.length - size, first, Math.max(groupTop, selectedLine - size + 1)));
						groupHits = lines.slice(groupTop, groupTop + size);
					} else {
						for (let i = start; i < Math.min(rows.length, start + size); i++) lines.push(i);
					}
					content = (tab === 0 ? groupHits : lines).map(rowIndex => {
						if (typeof rowIndex === "string") return theme.fg("muted", theme.bold(t(rowIndex)));
						const row = rows[rowIndex];
						const title = clean(row.title).replaceAll("\n", " ");
						active ||= !row.historical && running(row.status);
						const status = row.status ? statusBadge(row.status, row.historical ? 0 : frame, theme) : "";
						const selected = rowIndex === index;
						const marker = selected ? accent("› ") : "  ";
						const time = row.startTime && width - visibleWidth(status) >= 26 ? theme.fg("dim", row.startTime + " ") : "";
						const left = marker + time + (selected ? accent(title.trimEnd()) : title.trimEnd());
						return columns(left, status, width);
					});
					if (!content.length) content.push(tab === MEMORY_TAB ? t(memory?.error ? "Unavailable" : "No active memories.") : "No entries");
				}
				selection.update(content.map(s => truncateToWidth(s, width)), width);
				visible = content;
				content = content.map((line, i) => selection.highlight(line, i));
				animate(active && !selection.held);
				const heading = detail && (sections.length === 1 || !showTabs) ? accent(sections.length === 1 && !opened?.sections ? rows[index].title : `[${names[section]}]`) : showTabs ? tabs : accent(t(labels[tab]));
				const header = columns(heading, counter, width);
				const move = "↑↓ / Ctrl+P/N";
				const hints = detail ? `${sections.length > 1 ? "Tab Sections · " : ""}Esc ${detailIsRoot && !trail.length ? "Close" : "Back"} · ${move} Scroll` : width < 58 ? "Tab · Ctrl+P/N · Enter · Esc" : `Tab Views · ${move} Move · Enter Details · Esc Close`;
				const copyHelp = width >= 84 ? "y Line · Y Tab · m Markdown · " : "y/Y/m Copy · ";
				const link = detail && links()[linkIndex];
				const jump = detail && sections[section].taskGroups && link
					? `Tab Sections · Up/Down ${linkIndex + 1}/${links().length} · Enter Open · Esc Back · `
					: link ? `${links().length > 1 ? `[] ${linkIndex + 1}/${links().length} · ` : ""}Enter ${link.key} · ` : "";
				const keysText = (text: string) => text.replace(/\b[A-Za-z]+\b/g, t);
				let resourceHint = "";
				if (preview || (rows[index]?.resource && detail)) resourceHint = "[Esc] Back · [O] Open · Up/Down Scroll";
				else if (rows[index]?.resource) resourceHint = `[Enter] Preview · [O] Open · Up/Down ${index + 1}/${rows.length} · Tab Views · Esc Close`;
				else if (resources?.length) resourceHint = `[Enter] Preview · [O] Open · Up/Down ${linkIndex + 1}/${resources.length} · ${files ? 'p Copy ref · Esc Results' : 'Tab Sections'}`;
				resourceFooter = notice || selection.active ? "" : keysText(resourceHint);
				const monitorHint = monitor ? keysText(`${staleView ? "Refresh failed · Retrying · " : ""}↑↓ Move  Space Toggle  Enter ${workflow.action ? "Open" : "Details"}  f Focus  e/c All  Y Copy  `) + (link ? `${links().length > 1 ? "[] " : ""}O ${link.key}  ` : "") + keysText("Tab Views  Esc Back") : "";
				const shortcuts = detail ? (sections[section].progressPage ? 'C Progress · ' : '') + (sections[section].artifacts?.length ? 'F Files · ' : '') + (sections[section].expanded ? `D ${expanded ? 'Collapse' : 'Details'} · ` : '') : '';
				const archiveHint = progressArchive ? `Page ${progressArchive.index + 1} · [ Newer  ] Older · Esc History · ↑↓ Scroll` : "";
				const planHint = execution ? keysText(`${execution.notice ? "! Notice  " : ""}${staleView ? "Refresh failed · " : ""}↑↓ Move  Space Toggle  ${plan.child ? "o Child  " : ""}f Focus  e/c All  Y Copy  Tab Views  Esc Back`) + jump : "";
				const defaultControls = selection.active ? keysText("Ctrl+C Copy · Esc Clear") : archiveHint ? keysText(archiveHint) : planHint || monitorHint || keysText(shortcuts) + (sections[section]?.taskGroups ? keysText(jump) : jump) + keysText(detail && sections[section].taskGroups && link ? copyHelp : hints + " · " + copyHelp);
				const controls = !detail && tab === SOP_TAB && !selection.active
					? t(sopFilterMode ? "Type to filter · Backspace delete · Enter apply · Esc clear" : "Tab Views · Enter details · / Filter · K Switch · Esc Close")
					: defaultControls;
				const decisionHint = detail && !selection.active && !unavailable && opened?.memory
					? `${t(opened.memory.item.state === "approved" ? "A Retry save" : "A Approve   R Reject")} · D ${t(section ? "Summary" : "Details")} · Esc ${t("Back")}` : "";
				const footer = theme.fg("muted", notice || decisionHint || resourceFooter || controls);
				while (content.length < size) content.push("");
				const line = (text: string) => {
					const clipped = truncateToWidth(text, width);
					const padded = clipped + " ".repeat(Math.max(0, width - visibleWidth(clipped)));
					return framed ? border("│ ") + padded + border(" │") : padded;
				};
				const rule = "─".repeat(width + 2);
				const panel = framed
					? [border(`╭${rule}╮`), line(header), border(`├${rule}┤`), ...pinned.map(line), ...content.map(line), line(footer), border(`╰${rule}╯`)]
					: [...(height > 1 ? [header] : []), ...pinned, ...content, footer].slice(0, height).map(line);
				if (!fullscreen) return panel;
				// Own the margins so outside clicks cannot reach the session underneath.
				const screen = Array<string>(tui.terminal.rows).fill("");
				panel.forEach((row, i) => { screen[box.y + i] = " ".repeat(box.x) + row; });
				return screen;
			},
		};
	}, { overlay: true, overlayOptions: () => fullscreen
		? { anchor: "center", width: "100%", maxHeight: "100%", margin: 0 }
		: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } }).finally(stop);
	if (decision) await onMemoryDecision?.(decision);
}
