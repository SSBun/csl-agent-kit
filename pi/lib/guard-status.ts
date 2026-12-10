import { stripVTControlCharacters } from "node:util";
import { visibleWidth, type Component, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";

/** Preserve the mounted footer, including replacements made by other extensions. */
export function bindGuardStatus(tui: TUI, label: () => string, open: () => void): () => void {
	// Pi 1.8 mounts the footer last in both renderer modes. Its container survives setFooter().
	const footer = tui.children.at(-1);
	if (!footer || !("children" in footer)) throw new Error("当前 Pi 布局无法绑定 Guard 状态栏；请使用 /guard chat 或 /guard create。");
	const originalRender = footer.render;
	const originalMouse = footer.handleMouse;
	let regions: { y: number; start: number; end: number }[] = [];
	let renderedLabel = "";
	let pressed = false;
	const render: Component["render"] = function (this: Component, width) {
		const lines = originalRender.call(this, width);
		renderedLabel = label();
		regions = [];
		for (const [y, line] of lines.entries()) {
			const plain = stripVTControlCharacters(line);
			const index = plain.indexOf("🛡 Guard");
			if (index < 0) continue;
			const start = visibleWidth(plain.slice(0, index));
			regions.push({ y, start, end: Math.min(width, start + visibleWidth(renderedLabel)) });
		}
		return lines;
	};
	const mouse = function (this: Component, event: TuiMouseEvent) {
		if (pressed && (event.type === "release" || event.type === "drag")) {
			if (event.type === "release") pressed = false;
			return { handled: true, render: false };
		}
		if (tui.mode === "fullscreen" && renderedLabel === label() && event.button === "left" && !event.ctrl && !event.alt && !event.shift
			&& regions.some(region => event.y === region.y && event.x >= region.start && event.x < region.end)
			&& (event.type === "press" || event.type === "click")) {
			if (event.type === "press") pressed = true;
			if (event.type === "click") open();
			return { handled: true, render: false };
		}
		return originalMouse?.call(this, event);
	};
	footer.render = render;
	footer.handleMouse = mouse;
	return () => {
		regions = []; pressed = false;
		if (footer.render === render) footer.render = originalRender;
		if (footer.handleMouse === mouse) footer.handleMouse = originalMouse;
	};
}
