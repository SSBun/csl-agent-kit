export const reviewProgressPrompt = `When the review focus changes, you may start an assistant message with one public status line in the user's language: @progress <short activity sentence> followed by a newline. Limit to 96 characters. Describe only the current check. Never include reasoning, secrets, excerpts or findings. Do not add a turn or tool call for status. The host removes this optional leading line before parsing the final JSON report.`;

const prefix = /^@progress ([^\r\n]{1,96})\r?\n/u;
export const reviewBody = (text: string) => text.replace(prefix, "").trimStart();

// Keep only an explicitly published first line, never arbitrary response text.
export class ReviewActivity {
	private buffer = "";
	private complete = false;
	private tools = new Map<string, string>();
	private summary?: string;
	private since = Date.now();

	startMessage() { this.buffer = ""; this.complete = false; }
	append(delta: string) {
		if (this.complete) return false;
		this.buffer += delta.slice(0, 206 - this.buffer.length);
		if (!this.buffer.includes("\n") && this.buffer.length < 206) return false;
		this.complete = true;
		const line = prefix.exec(this.buffer)?.[1].replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
		this.buffer = "";
		if (!line) return false;
		this.summary = line;
		this.since = Date.now();
		return true;
	}
	tool(id: string, name?: string) {
		if (name) this.tools.set(id, name);
		else this.tools.delete(id);
		this.since = Date.now();
	}
	view() { return { summary: this.summary, tool: [...this.tools.values()].at(-1), since: this.since }; }
}
