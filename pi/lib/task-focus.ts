export const TASK_FOCUS_ENTRY_TYPE = "csl-task-focus";

export function restoreFocusedTask(entries: readonly unknown[]): string | undefined {
	for (let index = entries.length - 1; index >= 0; index--) {
		const entry = entries[index] as { type?: unknown; customType?: unknown; data?: { taskId?: unknown } };
		if (entry.type !== "custom" || entry.customType !== TASK_FOCUS_ENTRY_TYPE) continue;
		const taskId = entry.data?.taskId;
		return typeof taskId === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(taskId) ? taskId : undefined;
	}
	return undefined;
}
