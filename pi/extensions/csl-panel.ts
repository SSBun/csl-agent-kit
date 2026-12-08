import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Container, Text, type Component } from "@earendil-works/pi-tui";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT, type PanelSection } from "../lib/panel.ts";

/** Owns layout only. Each section owns its data, rendering and lifecycle. */
export default function cslPanel(pi: ExtensionAPI): void {
	const sections = new Map<PanelSection["id"], PanelSection["content"]>();
	const components = new Map<PanelSection["id"], { content: PanelSection["content"]; component: Component }>();
	let context: ExtensionContext | undefined;
	let container: Container | undefined;
	let repaint: (() => void) | undefined;
	let makeComponent: ((id: PanelSection["id"], content: NonNullable<PanelSection["content"]>) => void) | undefined;

	const paint = () => {
		if (!context?.hasUI) return;
		const ids = (["tasks", "guards"] as const).filter(id => sections.get(id) !== undefined);
		const ordered = ids.map(id => sections.get(id)!);
		if (context.mode !== "tui") {
			context.ui.setWidget("csl-panel", ordered.flatMap(content => Array.isArray(content) ? content : []), { placement: "aboveEditor" });
			return;
		}
		if (!ordered.length) {
			container = undefined;
			context.ui.setWidget("csl-panel", undefined, { placement: "aboveEditor" });
			return;
		}
		if (container && makeComponent) {
			container.clear();
			for (const id of ids) makeComponent(id, sections.get(id)!);
			repaint?.();
			return;
		}
		context.ui.setWidget("csl-panel", (tui, theme) => {
			container = new Container();
			repaint = () => tui.requestRender();
			makeComponent = (id, content) => {
				try {
					let cached = components.get(id);
					if (cached?.content !== content) {
						cached = { content, component: Array.isArray(content) ? new Text(content.join("\n"), 0, 0) : content(tui, theme) };
						components.set(id, cached);
					}
					container!.addChild(cached!.component);
				}
				catch (error) { container!.addChild(new Text(`⚠ ${String(error).replace(/[\x00-\x1f\x7f-\x9f]/g, " ").slice(0, 200)}`, 0, 0)); }
			};
			for (const id of ids) makeComponent(id, sections.get(id)!);
			return container;
		}, { placement: "aboveEditor" });
	};
	const unsubscribe = pi.events.on(PANEL_SECTION_EVENT, data => {
		const section = data as PanelSection;
		if (section.id !== "tasks" && section.id !== "guards") return;
		if (section.content === undefined) { sections.delete(section.id); components.delete(section.id); } else sections.set(section.id, section.content);
		paint();
	});
	pi.on("session_start", (_event, ctx) => {
		context = ctx;
		container = undefined;
		pi.events.emit(PANEL_READY_EVENT, {});
		paint();
	});
	pi.on("session_shutdown", () => {
		unsubscribe();
		if (context?.hasUI) context.ui.setWidget("csl-panel", undefined, { placement: "aboveEditor" });
		context = undefined; container = undefined; sections.clear(); components.clear();
	});
}
