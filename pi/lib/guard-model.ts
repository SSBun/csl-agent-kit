import { getSupportedThinkingLevels } from "@earendil-works/pi-ai/compat";
import { getAgentDir, ModelRuntime, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { join } from "node:path";

export type GuardModelSettings = {
	model: { provider: string; id: string };
	thinkingLevel: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
};

export async function guardCatalogue(signal?: AbortSignal) {
	const cancellation = signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000);
	// Use the same physical catalogue as the daemon, without main-session-only providers or routers.
	const runtime = await ModelRuntime.create({ authPath: join(getAgentDir(), "auth.json"), modelsPath: join(getAgentDir(), "models.json"), allowModelNetwork: false, signal: cancellation });
	if (signal?.aborted) return;
	if (runtime.getError()) throw new Error(runtime.getError());
	const models = [...runtime.getAvailableSnapshot()].sort((a, b) => `${a.provider}/${a.id}`.localeCompare(`${b.provider}/${b.id}`));
	if (!models.length) throw new Error("No authenticated Guard models available. Sign in to Pi first.");
	return models.map(model => ({ ...model, levels: getSupportedThinkingLevels(model) }));
}

export async function selectGuardModel(ctx: ExtensionContext, title: string, current?: Partial<GuardModelSettings>, signal?: AbortSignal): Promise<GuardModelSettings | undefined> {
	if (ctx.mode !== "tui") throw new Error("Guard 模型选择需要 Pi 交互界面。");
	const models = await guardCatalogue(signal);
	if (!models || signal?.aborted) return;
	const labels = models.map(model => `${model.provider}/${model.id}${model.provider === current?.model?.provider && model.id === current.model.id ? " · 当前" : ""}`);
	const selected = await ctx.ui.select(`${title} · 模型`, labels, { signal });
	if (selected === undefined || signal?.aborted) return;
	const model = models[labels.indexOf(selected)];
	const levels = model.levels;
	const thinkingLabels = levels.map(level => `${level}${level === current?.thinkingLevel ? " · 当前" : ""}`);
	const thinking = await ctx.ui.select(`${title} · ${model.id} · thinking`, thinkingLabels, { signal });
	if (thinking === undefined || signal?.aborted) return;
	return { model: { provider: model.provider, id: model.id }, thinkingLevel: levels[thinkingLabels.indexOf(thinking)] };
}
