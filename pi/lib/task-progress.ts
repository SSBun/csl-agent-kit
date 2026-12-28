export type StepProgress = {
	seq: number;
	at: string;
	advancedAt?: string;
	unit?: string;
	completed?: number;
	total?: number;
	milestoneIds?: string[];
	summary?: string;
	activity?: string;
	metrics?: { label: string; value: number }[];
	evidence?: { observed?: string; path?: string; throughRecord?: number };
	resume?: string;
	correction?: { seq: number; reason: string };
};

export function progressQuantity(progress: Pick<StepProgress, "completed" | "total">, unit?: string) {
	if (progress.completed === undefined) return "";
	const count = progress.total === undefined ? `${progress.completed}` : `${progress.completed}/${progress.total}`;
	return unit ? `${count} ${unit}` : count;
}

export function progressDetails(item: StepProgress) {
	const quantity = progressQuantity(item, item.unit);
	const e = item.evidence;
	const evidence = e && [e.observed, e.path, e.throughRecord && `through record ${e.throughRecord}`].filter(Boolean).join(" · ");
	return [quantity && `Progress  ${quantity}`, item.summary && `Interim result  ${item.summary}`,
		item.metrics?.length && item.metrics.map(metric => `${metric.label} ${metric.value}`).join(" · "),
		item.milestoneIds?.length && `Milestones  ${item.milestoneIds.join(", ")}`,
		item.activity && `Activity  ${item.activity}`, evidence && `Evidence  ${evidence}`, item.resume && `Resume  ${item.resume}`,
		item.correction && `Correction  ${item.correction.reason}`, `Reported  ${item.at}`,
		item.advancedAt && item.advancedAt !== item.at && `Last advance  ${item.advancedAt}`].filter((line): line is string => !!line);
}
