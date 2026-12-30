import { randomUUID } from "node:crypto";
import type { Run } from "./subagent-executor.ts";
import type { ParentChannel } from "./subagent-parent.ts";
interface Port {
	idle(): boolean;
	send(batch: string, results: unknown[]): void;
	runs(): Iterable<Run>;
	save(): void;
	result(run: Run): { delivery?: string };
	communication(run: Run): { updates?: ParentChannel["updates"]; requestDelivery?: string; request?: ParentChannel["request"] };
	wake(): void;
}
export class Messenger {
	private port: Port;
	constructor(port: Port) {
		this.port = port;
	}
	private closed = false;
	private deliveryTimer?: ReturnType<typeof setTimeout>;
	private receipts = new Map<string, ReturnType<typeof setTimeout>>();
	private messages() {
		return [...this.port.runs()].filter((run) => !run.muted && run.active && run.channel?.ready && !run.waiters);
	}
	// Keep busy-parent results here until Pi settles, so a later wait can still claim them.
	scheduleDelivery() {
		if (this.closed || this.deliveryTimer || (!this.ready().length && !this.messages().length)) return;
		this.deliveryTimer = setTimeout(() => {
			this.deliveryTimer = undefined;
			if (this.closed) return;
			const runs = this.ready();
			const messages = this.messages();
			if (!runs.length && !messages.length) return;
			const batch = randomUUID();
			let updatesStaged = false;
			try {
				if (!this.port.idle()) return;
				for (const run of runs) {
					run.batch = batch;
					run.delivery = "sending";
				}
				// Pi's extension sendMessage returns void. Only message_start confirms receipt.
				this.receipts.set(
					batch,
					setTimeout(() => this.receipt(batch, false, true), 30000),
				);
				const results = runs.map((run) => {
					const { delivery: _delivery, ...result } = this.port.result(run);
					return result;
				});
				this.port.save();
				const updates = messages.map((run) => {
					const update = this.port.communication(run);
					run.channel!.stage(batch);
					return {
						...update,
						updates: update.updates?.filter((item) => item.delivery === "pending"),
						request: update.requestDelivery === "pending" ? update.request : undefined,
						waitingForReply: update.requestDelivery === "pending",
					};
				});
				updatesStaged = true;
				this.port.send(batch, [...updates, ...results]);
			} catch {
				this.receipt(batch, false);
				if (updatesStaged && messages.some((run) => run.channel?.ready)) this.scheduleDelivery();
				for (const run of runs) if (run.delivery === "pending") run.delivery = "failed";
				this.port.save();
			}
		}, 50);
	}

	private ready() {
		return [...this.port.runs()].filter((run) => !run.muted && !run.active && !run.waiters && run.delivery === "pending");
	}

	receipt(batch: string, accepted = true, uncertain = false) {
		clearTimeout(this.receipts.get(batch));
		this.receipts.delete(batch);
		for (const run of this.port.runs()) {
			run.channel?.receipt(batch, accepted ? "delivered" : uncertain ? "unknown" : "failed");
			if (run.batch !== batch || run.delivery === "collected") continue;
			run.delivery = accepted ? "delivered" : "failed";
			if (accepted) {
				run.batch = undefined;
				run.settledDeliveryAt ??= Date.now();
			}
		}
		// Failed or unconfirmed sends can make urgent notices actionable again.
		if (!accepted) this.port.wake();
		this.port.save();
	}

	close() {
		this.closed = true;
		clearTimeout(this.deliveryTimer);
		for (const timer of this.receipts.values()) clearTimeout(timer);
		this.receipts.clear();
	}
}
