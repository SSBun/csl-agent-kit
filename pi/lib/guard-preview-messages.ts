export type PreviewMessage = {
	author: string;
	text: string;
	kind?: "thinking" | "tool-call" | "tool-result" | "mcp" | "permission" | "error" | "system" | "progress" | "retry" | "cancelled" | "attachment" | "summary";
	status?: string;
	meta?: string;
	detail?: string;
};

export function createPreviewMessages(): PreviewMessage[] {
	return [
		{ author: "Engagement", kind: "system", status: "CONNECTED", text: "Message gallery loaded. All calls, results, files and permissions below are fictional. No live connection.", meta: "Sample session · 13:01:12" },
		{ author: "You", text: "Inspect the current task, check the workspace, and show me what needs attention.", meta: "13:01:20" },
		{ author: "Engagement", text: "I'll inspect the task record and repository status, then compare the findings with the agreed target.", meta: "13:01:22" },
		{ author: "Engagement", kind: "thinking", status: "ILLUSTRATIVE", text: "Synthetic reasoning-status sample: reviewing task constraints and selecting the next inspection step.", detail: "This is authored placeholder text, not a model's private reasoning.", meta: "Preview only · 1.2s" },
		{ author: "read", kind: "tool-call", status: "SUCCEEDED", text: "Read the current task record.", detail: 'Arguments\n{ "path": "tasks/sample-task.md", "offset": 1, "limit": 80 }', meta: "call_read_01 · 24ms" },
		{ author: "read", kind: "tool-result", status: "SUCCESS", text: "Loaded 42 lines · 1.8 KB", detail: "# Sample task\nStatus: In Progress\nTarget: deliver the agreed interface and verify the result.", meta: "call_read_01 · text/plain" },
		{ author: "bash", kind: "tool-call", status: "SUCCEEDED", text: "Inspect local changes.", detail: 'Arguments\n{ "command": "git status --short", "timeout": 10 }', meta: "call_bash_02 · 86ms" },
		{ author: "bash", kind: "tool-result", status: "EXIT 0", text: "Workspace status returned successfully.", detail: " M src/overlay.ts\n?? docs/preview.html", meta: "call_bash_02 · stdout · 2 lines" },
		{ author: "context7 / query-docs", kind: "mcp", status: "SUCCEEDED", text: "Look up the ScrollView API in the connected documentation service.", detail: 'Server: context7\nTool: query-docs\nArguments: { "libraryId": "/sample/pi", "query": "ScrollView layout" }\nResult: use a bounded viewport and keep the header outside it.', meta: "mcp_docs_03 · 640ms · simulated" },
		{ author: "chrome-mcp-server / screenshot", kind: "mcp", status: "RUNNING", text: "Capturing the sample preview page…", detail: "Server: chrome-mcp-server\nTool: screenshot\nProgress: 2 / 3 · waiting for the sample page to settle", meta: "mcp_capture_04 · frozen progress sample" },
		{ author: "Engagement", kind: "progress", status: "IN PROGRESS", text: "Inspecting workspace evidence", detail: "[██████░░░░] 3 / 5 steps\nDone: task record, source entry point, working tree\nNext: layout check, result summary", meta: "Static progress example" },
		{ author: "Deployment permission", kind: "permission", status: "WAITING FOR USER", text: "A production deployment would require your approval.", detail: "Action: deploy sample-app\nTarget: production\nEffect: replace the currently served version\n[Approve — sample only]  [Deny — sample only]\nDisplay only. These labels do not grant permission or trigger actions.", meta: "No permission has been requested" },
		{ author: "bash", kind: "error", status: "EXIT 1", text: "Example build failed.", detail: "Command: npm run build\nstderr: src/overlay.ts:42 — missing required property 'height'\nNo deployment was attempted.", meta: "call_build_05 · 2.4s · simulated" },
		{ author: "context7 / query-docs", kind: "mcp", status: "ERROR", text: "The documentation service did not respond within the sample deadline.", detail: "Error: MCP_TIMEOUT\nServer: context7\nRequest: mcp_docs_06\nTimeout: 10 seconds\nNo result was received.", meta: "Simulated service failure" },
		{ author: "Connection recovery", kind: "retry", status: "RETRY 1 / 3", text: "Waiting before the next connection attempt.", detail: "Reason: temporary connection failure\nBackoff: 2 seconds\nThis gallery does not run a retry timer.", meta: "Static retry example" },
		{ author: "bash", kind: "cancelled", status: "CANCELLED", text: "The example command was cancelled before completion.", detail: "Command: npm run build\nCancellation source: user\nPartial output: preparing assets…\nFinal result: unavailable", meta: "call_build_07 · no automatic replay" },
		{ author: "Preview attachment", kind: "attachment", status: "IMAGE", text: "overlay-preview.png · 1280 × 800 · 184 KB", detail: "┌──────────────────────────────┐\n│  GUARD     [Waiting for you]  │\n│  MODEL     SCHEDULE    ROLE   │\n│  Message preview…            │\n└──────────────────────────────┘\nText placeholder only. No image file was created.", meta: "image/png · fictional attachment" },
		{ author: "Engagement", kind: "system", status: "RECONNECTED", text: "Connection restored. Sample state: waiting_user. Automatic supervision remains on hold.", meta: "13:01:54 · session preserved" },
		{ author: "Engagement", status: "STREAMING", text: "I've checked the task record. Next, I'm comparing the workspace changes with the agreed target… ▍", meta: "Frozen partial response · no stream is running" },
		{ author: "bash", kind: "tool-result", status: "TRUNCATED", text: "Showing the last 3 lines of a long sample output.", detail: "… 247 earlier lines omitted\nBundled 18 modules\nWrote output to dist/\nDone in 1.2s\n[Full output — fictional reference only]", meta: "call_output_08 · 250 lines total" },
		{ author: "Context management", kind: "system", status: "COMPACTED", text: "Earlier sample messages were summarized to keep the current context concise.", detail: "Before: 48,200 tokens\nAfter: 12,400 tokens\nPreserved: task target, constraints, unresolved decisions\nIllustrative values only. This preview does not compact the parent session.", meta: "Sample context event" },
		{ author: "Guard dispatch", kind: "system", status: "DELIVERED", text: "A sample continuation instruction was acknowledged by the target session.", detail: "Target: sample-session\nInstruction: continue the already authorized work\nReceipt: sample-receipt-09\nIllustration only. Nothing was actually dispatched.", meta: "Sample handoff and receipt" },
		{ author: "Engagement", kind: "summary", status: "CHECK COMPLETE", text: "The task is waiting for a user decision. Keep automatic supervision on hold.", detail: "✓ Task and working tree inspected (sample)\n! Build error and service timeout shown as examples\n→ Suggested next step: resolve the pending decision\nNo instruction was dispatched and no live tool was invoked.", meta: "End of message gallery · /samples to reset" },
	];
}
