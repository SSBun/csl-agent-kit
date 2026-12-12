export const guardStatuses = {
	idle: { icon: "○", dark: "#a4b1bd", light: "#475569" },
	configuring: { icon: "◇", dark: "#b9a9f4", light: "#5b3e98" },
	monitoring: { icon: "◎", dark: "#82ceaa", light: "#166534" },
	need_attention: { icon: "!", dark: "#ffab5c", light: "#a9440c" },
	completed: { icon: "✓", dark: "#b8e788", light: "#486916" },
} as const;

export type GuardStatus = keyof typeof guardStatuses;
export type GuardDisplay = { status: GuardStatus; configurationReady?: boolean; detail?: string };

export function guardStatusText({ status, configurationReady }: GuardDisplay): string {
	const icon = status === "idle" && configurationReady ? "✓" : guardStatuses[status].icon;
	return `${icon} ${status}`;
}
