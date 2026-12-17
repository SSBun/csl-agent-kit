import { taskPages, type Task } from "./current-plan.ts";
import type { BrowseRow } from "./task-browser.ts";

// Keep preview records in memory. The browser reads the same projection as /tasks.
export function complexPreview(): BrowseRow[][] {
	const now = Date.now();
	const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
	const topic = { id: "evaluation", title: "Evaluation pipeline · Preview" };
	const records = new Map<string, Task>();
	type Node = Task["nodes"][number];
	function step(id: string, title: string, status: string, reason?: string): Node {
		return { id, title, status, reason };
	}
	function task(id: string, title: string, status: string, parentId: string | undefined, goals: string[], nodes: Node[], edges?: Task["edges"]): Task {
		const task: Task = {
			id, title, status, parentId, topic, intent: "execute", version: 3, planRevision: 1, stale: [],
			createdAt: at(25), startedAt: at(20), updatedAt: at(0),
			targets: goals.map((description, i) => ({ id: `t${i + 1}`, description })),
			progress: { completed: nodes.filter(n => n.status === "completed").length, total: nodes.length },
			nodes, graphHash: edges ? "preview" : undefined, executions: [],
			edges: edges ?? nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, kind: "after" })),
			timeline: [{ at: at(25), type: "task.created" }, { at: at(20), type: "task.start" }],
		};
		records.set(id, task);
		return task;
	}
	const child = (t: Task): Node => ({ id: t.id, taskId: t.id, title: t.title, status: t.status });
	const audit = task("audit", "Check outliers", "in_progress", "metrics", ["Explain unusual score changes"], [
		step("sample", "Select the largest regressions", "completed"),
		step("trace", "Trace changes to individual runs", "in_progress"),
	]);
	const metrics = task("metrics", "Calculate quality scores", "in_progress", "pipeline", ["Compare scores against the baseline"], [
		step("normalize", "Normalize both datasets", "completed"), child(audit), step("aggregate", "Aggregate scores by category", "pending"),
	]);
	const report = task("report", "Build comparison report", "in_progress", "pipeline", ["Show changes for each category"], [
		step("layout", "Prepare report sections", "completed"), step("charts", "Draw score distributions", "in_progress"),
	]);
	const root = task("pipeline", "Build the evaluation pipeline · Preview", "in_progress", undefined, [
		"Validate all evaluation inputs", "Compare quality and latency against the baseline", "Deliver a reviewed regression report",
	], [
		step("input", "Validate 240 evaluation cases", "completed"), child(metrics), child(report),
		step("latency", "Compare timing", "blocked", "No baseline"),
		step("merge", "Merge results", "pending"), step("review", "Review the final report", "pending"),
	], [
		{ from: "input", to: "metrics", kind: "depends_on" }, { from: "input", to: "report", kind: "after" },
		{ from: "input", to: "latency", kind: "depends_on" }, { from: "metrics", to: "merge", kind: "depends_on" },
		{ from: "report", to: "merge", kind: "depends_on" }, { from: "latency", to: "merge", kind: "depends_on" },
		{ from: "merge", to: "review", kind: "after" },
	]);
	Object.assign(root.nodes[0], { startedAt: at(20), finishedAt: at(17), result: "Validated **240 cases**. All inputs match the shared schema." });
	root.executions.push({ nodeId: "input", provider: "worker", executionId: "demo-validation", planRevision: 1 });
	metrics.startedAt = report.startedAt = at(16);
	audit.startedAt = at(9);
	for (const owner of records.values()) {
		for (const node of owner.nodes) {
			if (node.status === "pending") node.waitingFor = owner.edges.filter(e => e.to === node.id).map(e => e.from);
			if (!node.taskId && node.status === "in_progress") node.startedAt = at(4);
		}
	}
	root.results = { t1: "All 240 cases matched the input schema." };
	root.background = { problem: "Identify regressions before the next release." };
	root.notes = [{ at: at(8), kind: "progress", text: "Input validation passed. The baseline lacks timing data." }];
	const items = [root, metrics, audit, report];
	const workspace = taskPages(items, id => records.get(id)!);
	return [workspace, [{ key: topic.id, title: topic.title, status: "active",
		detail: () => [`# ${topic.title}`, "Simulated data for workspace preview.", "## Tasks", ...items.map(t => `- ${t.title}`)].join("\n\n") }]];
}
