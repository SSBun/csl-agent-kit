import type { Theme } from "@earendil-works/pi-coding-agent";
import type { Component, TUI } from "@earendil-works/pi-tui";

export const PANEL_SECTION_EVENT = "csl:panel:section";
export const PANEL_READY_EVENT = "csl:panel:ready";
export type PanelContent = string[] | ((tui: Pick<TUI, "requestRender">, theme: Theme) => Component) | undefined;
export interface PanelSection {
	id: "tasks" | "guards";
	content: PanelContent;
}
