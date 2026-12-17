import { stripVTControlCharacters } from "node:util";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { visibleWidth } from "@earendil-works/pi-tui";

// Use the same TUI version as the host's widget callback.
type Widget = NonNullable<Parameters<ExtensionContext["ui"]["setWidget"]>[1]>;
type TUI = Parameters<Widget>[0];
type Component = TUI["children"][number];
type TuiMouseEvent = Parameters<NonNullable<Component["handleMouse"]>>[0];

type Action = { label: () => string; open: () => void };
// Pi can load the two extensions in separate module instances.
const binding = Symbol.for("csl.footer.actions");
type Footer = Component & { [binding]?: { actions: Set<Action>; dispose: () => void } };

function attach(tui: TUI, footer: Footer) {
	const actions = new Set<Action>();
	const originalRender = footer.render;
	const originalMouse = footer.handleMouse;
	let regions: { action: Action; text: string; y: number; start: number; end: number }[] = [];
	let pressed = false;
	const render: Component["render"] = function (this: Component, width) {
		const lines = originalRender.call(this, width);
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
