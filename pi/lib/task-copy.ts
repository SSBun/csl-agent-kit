import { stripVTControlCharacters } from "node:util";
import { visibleWidth } from "@earendil-works/pi-tui";
import type { BrowseRow } from "./task-browser.ts";
import type { Section } from "./task-detail.ts";

type Point = { x: number; y: number };
const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// Map terminal cells to complete graphemes, even for a backwards drag.
function bounds(text: string, left: number, right: number) {
	let col = 0, start = text.length, end = text.length;
	for (const { index, segment } of segments.segment(text)) {
		if (col > right) { end = index; break; }
		col += visibleWidth(segment);
		if (col > left && start === text.length) start = index;
	}
	return [start, end];
}
export class PanelSelection {
	private anchor?: Point;
	private focus?: Point;
	private rows: string[] = [];
	private width = 0;
	private dragging = false;
	get active() { return Boolean(this.focus); }
	get held() { return this.dragging || this.active; }
	clear() { this.anchor = this.focus = undefined; this.dragging = false; }
	update(lines: string[], width: number) {
		if (this.width !== width || this.rows.length !== lines.length) this.clear();
		this.width = width;
		if (!this.held) this.rows = lines.map(stripVTControlCharacters);
	}
	press(x: number, y: number) {
		this.clear();
		if (!this.rows[y] || x < 0 || x >= this.width) return;
		this.anchor = { x, y };
		this.dragging = true;
	}
	move(x: number, y: number, release: boolean) {
		if (!this.dragging || !this.anchor) return;
		if (x !== this.anchor.x || y !== this.anchor.y) this.focus = {
			x: Math.max(0, Math.min(this.width - 1, x)), y: Math.max(0, Math.min(this.rows.length - 1, y)),
		};
		if (release) this.dragging = false;
	}
	private range(y: number) {
		if (!this.anchor || !this.focus) return;
		let a = this.anchor, b = this.focus;
		if (a.y > b.y || (a.y === b.y && a.x > b.x)) [a, b] = [b, a];
		if (y < a.y || y > b.y) return;
		return bounds(this.rows[y], y === a.y ? a.x : 0, y === b.y ? b.x : this.width - 1);
	}
	highlight(line: string, y: number) {
		const range = this.range(y);
		if (!range) return line;
		const [a, b] = range, raw = this.rows[y];
		return raw.slice(0, a) + "\x1b[7m" + raw.slice(a, b) + "\x1b[27m" + raw.slice(b);
	}
	text() {
		return this.rows.flatMap((line, y) => {
			const range = this.range(y);
			return range ? [line.slice(...range).trimEnd()] : [];
		}).join("\n");
	}
}

export function copyRow(row: BrowseRow) {
	return [row.title, row.status].filter(Boolean).join(" · ");
}
export function copySection(s: Section) {
	if (!s.diagram) return s.expanded ?? s.body;
	const graph = s.diagram(4096).map(row => row.text).join("\n");
	return [s.body, `\`\`\`text\n${graph}\n\`\`\``, s.appendix].filter(Boolean).join("\n\n");
}
export function copyRecord(sections: Section[]) {
	if (sections.length === 1) return copySection(sections[0]);
	const title = sections[0].body.split("\n")[0];
	return [title, ...sections.map(s => {
		const source = copySection(s);
		return `## ${s.name}\n\n${source.startsWith(title + "\n\n") ? source.slice(title.length + 2) : source}`;
	})].join("\n\n");
}
