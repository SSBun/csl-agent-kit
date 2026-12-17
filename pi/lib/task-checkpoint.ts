export type StepCheckpoint = {
	checkpointId: string;
	at: string;
	advancedAt?: string;
	unit?: string;
	progress: { completed?: number; total?: number; milestoneIds?: string[] };
	summary: string;
	activity?: string;
	metrics?: { label: string; value: number }[];
	evidence: { observed: string; path?: string; throughRecord?: number };
	resume?: string;
	correction?: { checkpointId: string; reason: string };
};

export function checkpointQuantity(progress: StepCheckpoint["progress"], unit?: string) {
	if (progress.completed === undefined) return "";
	const count = progress.total === undefined ? `${progress.completed}` : `${progress.completed}/${progress.total}`;
	return unit ? `${count} ${unit}` : count;
}

export function checkpointDetails(item: StepCheckpoint) {
	const quantity = checkpointQuantity(item.progress, item.unit);
	const evidence = [item.evidence.observed, item.evidence.path, item.evidence.throughRecord && `through record ${item.evidence.throughRecord}`].filter(Boolean).join(" · ");
	return [quantity && `Progress  ${quantity}`, `Interim result  ${item.summary}`,
		item.metrics?.length && item.metrics.map(metric => `${metric.label} ${metric.value}`).join(" · "),
		item.progress.milestoneIds?.length && `Milestones  ${item.progress.milestoneIds.join(", ")}`,
		item.activity && `Activity  ${item.activity}`, `Evidence  ${evidence}`, item.resume && `Resume  ${item.resume}`,
		item.correction && `Correction  ${item.correction.reason}`, `Reported  ${item.at}`,
		item.advancedAt && item.advancedAt !== item.at && `Last advance  ${item.advancedAt}`].filter((line): line is string => !!line);
}
