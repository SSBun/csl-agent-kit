import type { Theme } from "@earendil-works/pi-coding-agent";
import { visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

type Edge = { from: string; to: string; kind: string };
export type Flow = { after: string[]; span: number; before: string[]; marker: string; continuation: string; label: string; incoming: string };

// One open lane per edge. Only merge lanes at their actual destination.
export function route(ids: string[], edges: Edge[], sequential: boolean): Flow[] {
	const outgoing = new Map(ids.map(id => [id, [] as Edge[]]));
	const inbound = new Map(ids.map(id => [id, [] as Edge[]]));
	for (const edge of edges) {
		outgoing.get(edge.from)!.push(edge);
		inbound.get(edge.to)!.push(edge);
	}
	const sources = (id: string) => sequential ? "" : inbound.get(id)!.map(e => `${e.from} ${e.kind === "depends_on" ? "⇒" : "→"} ${id}`).join(", ");
	// Bound rendering work for very wide graphs. Retain every named edge.
	let open = 0;
	for (const id of ids) {
		open += outgoing.get(id)!.length - inbound.get(id)!.length;
		if (open > 64) return ids.map(label => ({ label, incoming: sources(label), marker: "◆", continuation: "", span: 1, before: [], after: [] }));
	}
	const lanes: (Edge | undefined)[] = [];
	const free = () => {
		const index = lanes.indexOf(undefined);
		return index < 0 ? lanes.length : index;
	};
	const rails = (at = -1, glyph = "") => lanes.map((edge, i) => i === at ? glyph : edge ? "│" : " ").join("  ").trimEnd();
	function junction(ports: number[], split: boolean) {
		const left = ports[0], right = ports[ports.length - 1];
		const connected = new Set(ports);
		return lanes.map((edge, i) => {
			if (i < left || i > right) return edge ? "│  " : "   ";
			if (i === right) return split ? "┐  " : "┘  ";
			if (i === left) return "├──";
			if (connected.has(i)) return split ? "┬──" : "┴──";
			return edge ? "╪──" : "───";
		}).join("").trimEnd();
	}
	let span = 1;
	const rows = ids.map((id, index) => {
		const ports = lanes.flatMap((edge, i) => edge?.to === id ? [i] : []);
		const at = ports[0] ?? free();
		const inputs = ports.map(i => lanes[i]!);
		const before: string[] = [];
		if (ports.length > 1) before.push(junction(ports, false));
		for (const i of ports) lanes[i] = undefined;
		lanes[at] = undefined;
		if (ports.length) before.push(rails(at, inputs.every(e => e.kind === "depends_on") ? "⇓" : "↓"));
		const marker = rails(at, "◆");
		const outputs = outgoing.get(id)!;
		if (outputs.length) lanes[at] = outputs[0];
		const continuation = rails();
		const branches = [at];
		let i = at + 1;
		for (const edge of outputs.slice(1)) {
			while (lanes[i]) i++;
			lanes[i] = edge;
			branches.push(i);
		}
		span = Math.max(span, lanes.length * 3 - 2);
		const after = branches.length > 1 ? [junction(branches, true)] : [];
		while (lanes.length && !lanes.at(-1)) lanes.pop();
		return { before, marker, continuation, after, incoming: sources(id), label: sequential ? `Step ${index + 1}` : id };
	});
	return rows.map(row => ({ ...row, span }));
}

const lanesPalette = ["accent", "success", "warning", "mdLink", "mdCode"] as const;
const frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
export const running = (state?: string) => state === "running" || state === "in progress";
export function stateStyle(state: string, frame: number) {
	if (running(state)) return [frames[frame % frames.length], "accent"] as const;
	if (["completed", "done"].includes(state)) return ["✓", "success"] as const;
	if (["failed", "blocked", "unavailable"].includes(state)) return ["!", "error"] as const;
	if (state === "in review") return ["◎", "warning"] as const;
	if (state === "paused") return ["Ⅱ", "warning"] as const;
	if (state === "ready") return ["◇", "accent"] as const;
	return [state.endsWith(" · legacy") ? "◷" : state === "cancelled" ? "×" : state === "unknown" ? "?" : "○", "muted"] as const;
}

// Keep the node on the box-drawing grid. Only the badge changes between frames.
export function statusBadge(state: string, frame: number, theme: Pick<Theme, "fg">) {
	const [symbol, color] = stateStyle(state, frame);
	const icon = running(state) ? `${symbol} ` : "";
	return theme.fg(color, `\x1b[7m ${icon}${state} \x1b[27m`);
}
export const badgeWidth = (state: string) => visibleWidth(state) + (running(state) ? 4 : 2);

// Decorate the fixed-width lane prefix only, after wrapping the plain text.
export function paintFlow(text: string, state: string | undefined, frame: number, theme: Pick<Theme, "fg">) {
	const [, color] = stateStyle(state ?? "", frame);
	const prefix = text.match(/^[ │↓⇓◆├┬┐─┴┘╪]+/)?.[0] ?? "";
	const indent = prefix.startsWith("  ") && prefix.search(/[^ ]/) % 3 === 2 ? 2 : 0;
	const chart = prefix.replace(/[^ ]/g, (glyph, index) => {
		if (glyph === "◆") return theme.fg(color, "╂");
		const lane = Math.floor((index - indent) / 3);
		return theme.fg(lanesPalette[lane % lanesPalette.length], glyph === "↓" || glyph === "⇓" ? "│" : glyph);
	});
	return chart + text.slice(prefix.length);
}

export function flowLines(flow: Flow, title: string, width: number, indent = width >= 24 ? "  " : "") {
	const span = flow.span;
	const compact = span + indent.length + 10 > width;
	const prefix = compact ? "◆ " : indent + flow.marker.padEnd(span) + "  ";
	const hanging = compact ? "  " : indent + flow.continuation.padEnd(span) + "  ";
	const label = `${flow.label}  ${title}${flow.incoming ? `  (${flow.incoming})` : ""}`;
	const body = wrapTextWithAnsi(label, Math.max(2, width - visibleWidth(prefix))).map((s, i) => (i ? hanging : prefix) + s);
	return { before: compact ? [] : flow.before.map(s => indent + s), body, hanging, after: compact ? [] : flow.after.map(s => indent + s) };
}
