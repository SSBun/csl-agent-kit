import { getMarkdownTheme, type Theme } from "@earendil-works/pi-coding-agent";
import { Markdown, Text, parseColor, truncateToWidth, visibleWidth, type Component } from "@earendil-works/pi-tui";

import { statusTitle, type GuardSignal } from "./guard-presentation.ts";

export type GuardMessage = {
	signal?: GuardSignal;
	author: string;
	at?: number;
	text: string;
	kind?: "thinking" | "tool-call" | "tool-result" | "mcp" | "permission" | "error" | "system" | "progress" | "retry" | "cancelled" | "attachment" | "summary";
	status?: string;
	meta?: string;
	detail?: string;
	finalResponse?: boolean;
	intermediate?: boolean;
	collapsed?: boolean;
	inputId?: string;
};

export type GuardHistoryItem = {
	role: string;
	at?: number;
	text: string;
	toolName?: string;
	toolCallId?: string;
	isError?: boolean;
	calls?: { name: string; id?: string; arguments?: string }[];
};

export function guardHistoryMessages(history: GuardHistoryItem[], streaming = false): GuardMessage[] {
	return history.flatMap((item, index) => {
		const messages: GuardMessage[] = [];
		if (item.role === "toolResult") {
			messages.push({ author: item.toolName || "Tool", kind: item.toolName?.startsWith("mcp") ? "mcp" : "tool-result", status: item.isError ? "ERROR" : "FINISHED", text: item.isError ? "Tool failed. Expand details to view its output." : "Tool output", detail: item.text, meta: item.toolCallId });
		} else if (item.text.trim()) {
			const user = item.role === "user";
			const automatic = user && item.text.startsWith("Automatic wake:");
			const inputMarker = user ? /^\[Guard (?:direct user input|用户直接输入) \| input=([a-f0-9]{20})\]\n/.exec(item.text) : null;
			const text = inputMarker ? item.text.slice(inputMarker[0].length) : item.text;
			const assistant = item.role === "assistant";
			const intermediate = assistant && Boolean(item.calls?.length);
			const finalResponse = assistant && !intermediate && (history[index + 1]?.role === "user" || (!streaming && index === history.length - 1));
			messages.push({ author: automatic ? "Automatic wake" : user ? "You" : "Guard", kind: automatic ? "system" : undefined, text, intermediate, finalResponse, inputId: inputMarker?.[1] });
		}
		for (const call of item.calls || []) messages.push({ author: call.name, kind: call.name.startsWith("mcp") ? "mcp" : "tool-call", status: "RECORDED", text: "Recorded tool invocation", detail: call.arguments, meta: call.id });
		return messages.map(message => ({ ...message, at: item.at }));
	});
}

const messageTime = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" });

const messageStyles = {
	thinking: ["⋯", "THINKING", "#b1a1d6", "#675281"],
	"tool-call": ["↗", "TOOL CALL", "#86b9d4", "#286382"],
	"tool-result": ["↙", "TOOL RESULT", "#82ceaa", "#32684c"],
	mcp: ["◇", "MCP INVOKE", "#c2a5e8", "#74528f"],
	permission: ["?", "PERMISSION", "#e6bf72", "#875e1c"],
	error: ["✕", "ERROR", "#dd918c", "#a3423b"],
	system: ["○", "SYSTEM", "#a4b1bd", "#586b78"],
	progress: ["◌", "PROGRESS", "#e6bf72", "#875e1c"],
	retry: ["↻", "RETRY", "#e6bf72", "#875e1c"],
	cancelled: ["■", "CANCELLED", "#a4b1bd", "#586b78"],
	attachment: ["▧", "ATTACHMENT", "#86b9d4", "#286382"],
	summary: ["✓", "SUMMARY", "#82ceaa", "#32684c"],
} as const;

function detailLines(text: string): { lines: string[]; truncated: boolean } {
	let content = text;
	try { content = JSON.stringify(JSON.parse(text), null, 2); } catch { /* Plain tool output stays plain. */ }
	const bounded = content.slice(0, 4000);
	const lines = bounded.split("\n");
	return { lines: lines.slice(0, 10), truncated: content.length > bounded.length || lines.length > 10 };
}

type ThemeColors = readonly [dark: string, light: string];
type MessagePalette = {
	user: ThemeColors;
	assistant: ThemeColors;
	userHeaderBackground: ThemeColors;
	finalResponseHeaderBackground: ThemeColors;
};

/** Shared message palette and layout for the real Guard overlay and its preview. */
export class GuardMessageList implements Component {
	private messages: GuardMessage[] = [];
	private cachedWidth?: number;
	private cachedLines?: string[];

	constructor(private theme: Theme, private palette?: MessagePalette) {}

	setMessages(messages: GuardMessage[]): void {
		this.messages = messages;
		this.invalidate();
	}

	render(width: number): string[] {
		if (this.cachedWidth === width && this.cachedLines) return this.cachedLines;
		const th = this.theme, output: string[] = [];
		let expandedBefore = false;
		for (const message of this.messages) {
			const compact = message.collapsed || !!message.signal;
			if (output.length && (expandedBefore || !compact)) output.push("");
			expandedBefore = !compact;
			if (message.signal) {
				const title = statusTitle(th, message.signal);
				const line = title + (message.text ? ` ${message.text}` : "");
				const stamp = message.at && Number.isFinite(message.at) ? messageTime.format(new Date(message.at)) : "";
				const gap = width - visibleWidth(line) - visibleWidth(stamp);
				if (stamp && gap >= 2 && !line.includes("\n")) output.push(line + " ".repeat(gap) + th.fg("dim", stamp));
				else output.push(...new Text(line, 0, 0).render(width));
				continue;
			}
			const appearance = th.appearance === "dark" ? 0 : 1;
			const isUser = !message.kind && message.author === "You";
			const style = message.kind ? messageStyles[message.kind] : isUser
				? ["›", "USER", "#86b9d4", "#286382"] as const : ["◆", "ASSISTANT", "#82ceaa", "#32684c"] as const;
			const color = message.status === "ERROR" ? parseColor(th.appearance === "dark" ? "#dd918c" : "#a3423b")
				: message.status === "RUNNING" || message.status === "STREAMING" ? parseColor(th.appearance === "dark" ? "#e6bf72" : "#875e1c")
				: parseColor(style[th.appearance === "dark" ? 2 : 3]);
			const prefix = !message.kind ? this.palette?.[isUser ? "user" : "assistant"]
				: message.kind === "summary" ? this.palette?.assistant : undefined;
			const status = message.status ? `  [${message.status}]` : "";
			const nameWidth = width - visibleWidth(`▸ ${style[0]} ${style[1]}  ${status}`);
			const name = message.collapsed ? truncateToWidth(message.author, Math.max(0, nameWidth), "…") : message.author;
			const author = `  ${name}${status}`;
			const paintTitle = (text: string) => th.style(text, { fg: color, bold: true });
			const headerBackground = isUser ? this.palette?.userHeaderBackground
				: message.finalResponse ? this.palette?.finalResponseHeaderBackground : undefined;
			const prefixColor = prefix && parseColor(prefix[appearance]);
			const label = prefixColor && headerBackground
				? th.style(style[1], { fg: prefixColor, bold: true }) + paintTitle(author)
				: paintTitle(style[1] + author);
			const title = prefixColor
				? th.style(style[0], { fg: prefixColor, bold: true }) + " " + label
				: paintTitle(`${style[0]} ${style[1]}${author}`);
			const heading = message.collapsed ? `${th.fg("muted", "▸")} ${title}` : title;
			const time = new Date(message.at ?? NaN);
			const timestamp = Number.isFinite(time.getTime()) ? `  ${messageTime.format(time)}` : "";
			const timeLabel = timestamp && visibleWidth(heading) + timestamp.length <= width ? th.fg("dim", timestamp) : "";
			if (message.collapsed) {
				output.push(truncateToWidth(heading, width, "…") + timeLabel);
				continue;
			}
			const titleLines = new Text(heading, 0, 0).render(width);
			const bg = headerBackground && parseColor(headerBackground[appearance]);
			output.push(...titleLines.map((line, index) => {
				const text = line.trimEnd();
				const headingText = bg ? th.style(text, { bg }) : text;
				return headingText + (index === 0 ? timeLabel : "");
			}));
			if (message.meta) output.push(...new Text(th.fg("dim", `  ${message.meta}`), 0, 0).render(width));
			if (message.text) {
				const body = new Markdown(message.text, 0, 0, getMarkdownTheme()).render(Math.max(1, width - 2));
				output.push(...body.map(line => `  ${line}`));
			}
			if (message.detail) {
				output.push(...new Text(th.fg("borderMuted", "  ├─ Details"), 0, 0).render(width));
				const detail = detailLines(message.detail);
				let detailRows = 0;
				for (const line of detail.lines) {
					// Bound by rendered rows too: one minified line can wrap across a whole viewport.
					const rows = new Text(th.fg("muted", line), 0, 0).render(Math.max(1, width - 4));
					const room = Math.max(0, 12 - detailRows);
					for (const row of rows.slice(0, room)) output.push(th.fg("borderMuted", "  │ ") + row);
					detailRows += Math.min(room, rows.length);
					if (rows.length > room) detail.truncated = true;
				}
				if (detail.truncated) output.push(...new Text(th.fg("dim", "  │ … output shortened"), 0, 0).render(width));
				output.push(...new Text(th.fg("borderMuted", "  ╰─"), 0, 0).render(width));
			}
		}
		this.cachedWidth = width;
		this.cachedLines = output.map(line => truncateToWidth(line, width, ""));
		return this.cachedLines;
	}

	invalidate(): void { this.cachedWidth = undefined; this.cachedLines = undefined; }
}
