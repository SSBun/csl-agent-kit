export const guardInstructionType = "csl-guard-instruction";

export type GuardDelivery = { guardId: string; wakeId: string };

export function guardDelivery(message: { customType?: string; details?: unknown }): GuardDelivery | undefined {
	if (message.customType !== guardInstructionType || !message.details || typeof message.details !== "object") return;
	const { guardId, wakeId } = message.details as Partial<GuardDelivery>;
	if (typeof guardId === "string" && /^[a-f0-9]{20}$/.test(guardId) && typeof wakeId === "string" && wakeId.length > 0) return { guardId, wakeId };
}
