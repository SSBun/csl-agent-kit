import { stripVTControlCharacters } from "node:util";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

// Use the same TUI version as the host's widget callback.
type Widget = NonNullable<Parameters<ExtensionContext["ui"]["setWidget"]>[1]>;
type TUI = Parameters<Widget>[0];
type Component = TUI["children"][number];
type TuiMouseEvent = Parameters<NonNullable<Component["handleMouse"]>>[0];

type Action = { label: () => string; open: () => void };
// Pi can load the two extensions in separate module instances.
const binding = Symbol.for("csl.footer.actions");
type Footer = Component & { [binding]?: { actions: Set<Action>; dispose: () => void } };

// Only replace the stock Pi status row when its complete source matches the rendered row.
// Keep third-party status maps and any custom footer untouched.
function compactStatuses(footer: Footer, lines: string[], width: number) {
	const children = (footer as { children?: { footerData?: { getExtensionStatuses?: () => Map<string, string> } }[] }).children;
	if (!Array.isArray(children) || children.length !== 1 || lines.length !== 3) return;
	const data = children[0]?.footerData;
	if (typeof data?.getExtensionStatuses !== "function") return;
	const statuses = data.getExtensionStatuses();
	if (!(statuses instanceof Map) || !statuses.has("!csl-guard")) return;
	const entries = [...statuses].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({
		key, text: value.replace(/[\r\n\t]/g, " ").replace(/ +/g, " ").trim(),
	}));
	const original = entries.map(e => e.text).join(" ");
	if (stripVTControlCharacters(truncateToWidth(original, width, "...")) !== stripVTControlCharacters(lines[2])) return;
	const segments = entries.filter(e => e.text).map(({ key, text }) => {
		const plain = stripVTControlCharacters(text);
		if (key === "git-local-status") {
			const dirty = /^●\s*git dirty\((\d+)\)$/.exec(plain);
			if (dirty) return text.replace(plain, `Git Δ${dirty[1]}`);
			if (plain === "✓ git clean") return text.replace(plain, "Git ✓");
		}
		const mcp = /^(?:🔌\s*)?MCP:\s*(\d+) servers? enabled$/.exec(plain);
		if (mcp) return text.replace(plain, `MCP ${mcp[1]}`);
		return text;
	});
	const separator = "\x1b[90m│\x1b[39m";
	const roomy = segments.join(` ${separator} `);
	lines[2] = truncateToWidth(visibleWidth(roomy) <= width ? roomy : segments.join(separator), width, "…");
}

function attach(tui: TUI, footer: Footer) {
	const actions = new Set<Action>();
	const originalRender = footer.render;
	const originalMouse = footer.handleMouse;
	let regions: { action: Action; text: string; y: number; start: number; end: number }[] = [];
	let pressed = false;
	const render: Component["render"] = function (this: Component, width) {
		const lines = originalRender.call(this, width);
		compactStatuses(footer, lines, width);
		regions = [];
		for (const action of actions) {
			const text = stripVTControlCharacters(action.label());
			if (!text) continue;
			for (let y = lines.length - 1; y >= 0; y--) {
				const plain = stripVTControlCharacters(lines[y]);
				const index = plain.indexOf(text);
				if (index < 0 || /\w/.test(plain[index - 1] ?? "") || /\w/.test(plain[index + text.length] ?? "")) continue;
				const start = visibleWidth(plain.slice(0, index));
				regions.push({ action, text, y, start, end: Math.min(width, start + visibleWidth(text)) });
				break;
			}
		}
		return lines;
	};
	const mouse = function (this: Component, event: TuiMouseEvent) {
		if (pressed && (event.type === "release" || event.type === "drag")) {
			if (event.type === "release") pressed = false;
			return { handled: true, render: false };
		}
		const hit = regions.find(r => event.y === r.y && event.x >= r.start && event.x < r.end
			&& actions.has(r.action) && r.text === stripVTControlCharacters(r.action.label()));
		if (tui.mode === "fullscreen" && hit && event.button === "left" && !event.ctrl && !event.alt && !event.shift
			&& (event.type === "press" || event.type === "click")) {
			if (event.type === "press") pressed = true;
			if (event.type === "click") hit.action.open();
			return { handled: true, render: false };
		}
		return originalMouse?.call(this, event);
	};
	footer.render = render;
	footer.handleMouse = mouse;
	return { actions, dispose() {
		regions = []; pressed = false;
		if (footer.render === render) footer.render = originalRender;
		if (footer.handleMouse === mouse) footer.handleMouse = originalMouse;
		delete footer[binding];
	} };
}

export function bindFooterStatus(tui: TUI, label: () => string, open: () => void): () => void {
	const footer = tui.children.at(-1) as Footer | undefined;
	if (!footer || !("children" in footer)) return () => {};
	const shared = footer[binding] ??= attach(tui, footer);
	const action = { label, open };
	shared.actions.add(action);
	return () => {
		if (shared.actions.delete(action) && !shared.actions.size) shared.dispose();
	};
}

export const bindGuardStatus = bindFooterStatus;
