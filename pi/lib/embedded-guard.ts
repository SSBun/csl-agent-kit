import { createRequire } from "node:module";
import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { evidence as workspaceEvidence } from './subagent-workspace.ts';
import {assessmentInput, evaluate, progressSeq, progressAdvanced, type Assessor} from './guard-goal.ts';
import {reconcile} from './guard-controller.ts';
import { prepareLoop, settleLoop, roundTask } from './guard-loop.ts';
import { initialControl, policy, type Control, type Policy } from './guard-controller.ts';
import { store, verifyReview } from "./task-store.ts";

function canonicalPath(file: string): string {
	const absolute = resolve(file);
	return existsSync(absolute) ? realpathSync(absolute) : join(canonicalPath(dirname(absolute)), basename(absolute));
}

const load = createRequire(import.meta.url);
const io = load("../../bin/guards/runtime.js");
const calendar = load("../../bin/guards/schedule.js");
type Schedule = { intervalSeconds: number } | { cron: string; timeZone: string };
type Plan = Policy & {
	name: string; goal: string; instruction: string; schedule: Schedule; rounds?: number;
	taskId?: string; tool?: string; match?: Record<string, string>; minimum: number;
	noProgressLimit: number; startNow: boolean; durationSeconds?: number;
};
type Receipt = { id: string; tool: string; ok?: boolean; matched: boolean };
type Attempt = { operation: string; attempt: string; startedAt: number; observedAt: number; outcome: string;
	seen: boolean; receipts: Receipt[]; note?: string; summary?: string };
export type Guard = {
	control?: Control; guardId: string; plan: Plan; status: string; reason: string; finished: number; verified: number;
	failed: number; retries: number; nextAt: number; deadline?: number; history: Attempt[]; pending?: Attempt;
	progress: number; revision: number; taskRevision?: number; deleted?: boolean;
};
type Host = { assess?: Assessor; idle(): boolean; focus(): string | undefined; send(g: Guard, a: Attempt, text: string): void; changed(): void; error(message: string): void };
const readOnly = (r: Receipt) => ["read", "grep", "find", "ls", "task_focus"].includes(r.tool);
const active = (g: Guard) => g.status === "waiting" || g.status === "running";
const terminal = (g: Guard) => ["completed", "stopped", "limit_reached", "exhausted"].includes(g.status);
const id = () => io.id() as string;
const number = (v: unknown, max: number) => {
	if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1 || v > max) throw new Error(`Expected an integer from 1 to ${max}`);
	return v;
};
function text(value: unknown, max = 2000) {
	if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error("Missing or oversized Guard text");
	return value.trim();
}
function schedule(input: any): Schedule {
	if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !["cron", "timeZone", "intervalSeconds"].includes(k))) throw new Error("Invalid schedule");
	if (input.intervalSeconds !== undefined && input.timeZone !== undefined) throw new Error("Time zone requires cron");
	if (input.timeZone !== undefined && typeof input.timeZone !== "string") throw new Error("Invalid time zone");
	const value = calendar.normalize(input);
	calendar.next(value);
	return value;
}
function plan(input: any): Plan {
	if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Expected a plan object");
	const fields = ["mode", "criteria", "cadence", "missed", "minimumDeliverySeconds", "name", "goal", "instruction", "schedule", "rounds", "taskId", "tool", "match", "minimum", "noProgressLimit", "startNow", "durationSeconds"];
	for (const key of Object.keys(input)) if (!fields.includes(key)) throw new Error(`Unsupported plan field: ${key}`);
	const mode = policy(input);
	const goal = text(input.goal);
	const timing = schedule(input.schedule ?? { intervalSeconds: 300 });
	const { taskId, tool, match } = input;
	if (tool !== undefined && !tool || taskId !== undefined && !taskId) throw new Error("Invalid source");
	if (taskId && input.minimum !== undefined && input.minimum !== 1) throw new Error("Call count requires a tool");
	if (mode.mode !== 'loop' && Boolean(taskId) === Boolean(tool)) throw new Error("Specify one acceptance source: taskId or tool");
	if (taskId && (typeof taskId !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(taskId))) throw new Error("Invalid task ID");
	if (tool && (typeof tool !== "string" || !/^[\w:.-]{1,128}$/.test(tool) || /^(guard_|task_focus$)/.test(tool))) throw new Error("Invalid evidence tool");
	if (match !== undefined && (!tool || !match || typeof match !== "object" || Array.isArray(match) || JSON.stringify(match).length > 2000 || Object.values(match).some(v => typeof v !== "string"))) throw new Error("Use exact string argument matches");
	if (tool && input.rounds === undefined && input.durationSeconds === undefined && input.schedule === undefined) throw new Error("Recurring work requires an explicit schedule or limit");
	if (input.startNow !== undefined && typeof input.startNow !== "boolean") throw new Error("Invalid startNow");
	return { ...mode, name: text(input.name, 80), goal, instruction: text(input.instruction ?? goal, 4000), schedule: timing,
		startNow: input.startNow ?? !("cron" in timing), taskId, tool, match, minimum: number(input.minimum ?? 1, 100),
		noProgressLimit: number(input.noProgressLimit ?? 3, 10), rounds: input.rounds === undefined ? undefined : number(input.rounds, 1000000),
		durationSeconds: input.durationSeconds === undefined ? undefined : number(input.durationSeconds, 31536000) };
}

// A single owner and one timer per persistent main session. No worker or IPC.
export class EmbeddedGuard {
	private rows: Guard[] = [];
	private timer?: ReturnType<typeof setTimeout>;
	private release?: () => void;
	private closed = false;
	private file: string;
	private dir: string;
	private target: string;
	private workspace: string;
	private host: Host;
	readonly legacy: string[];
	constructor(sessionFile: string, sessionId: string, workspace: string, host: Host) {
		this.host = host;
		this.workspace = realpathSync(workspace);
		const file = canonicalPath(sessionFile);
		this.target = io.hash(`${file}\n${sessionId}`);
		this.dir = io.location(this.target);
		this.file = join(this.dir, "embedded-v2.json");
		this.legacy = io.list(this.target).map((c: any) => c.guardId);
		if (existsSync(this.file)) this.connect();
	}
	private connect() {
		if (this.closed) throw new Error("Guard runtime closed");
		if (this.release) return;
		const identity = io.processIdentity();
		if (!identity) throw new Error("Cannot verify session owner");
		const release = io.acquire(join(this.dir, "owner.lock"), { ...identity, instanceId: id() });
		try {
			const old = io.read(join(this.dir, "inbox.json"));
			const settled = new Set(["proposed", "discarded", "settled", "acknowledged"]);
			if (old !== null && (old.schema !== "csl-guard-inbox/v1" || !Array.isArray(old.entries) ||
				old.entries.some((e: { state: string }) => !settled.has(e?.state)))) {
				throw new Error("Unresolved legacy delivery. Reconcile it with the previous release before enabling this session.");
			}
			const saved = io.read(this.file);
			if (saved && (saved.schema !== 2 || saved.workspace !== this.workspace || saved.target !== this.target)) throw new Error("Guard session mismatch");
			this.rows = saved?.rows ?? [];
			for (const g of this.rows) {
				g.plan = plan(g.plan);
				if (g.plan.mode && !g.control) throw Error('Missing Guard state');
				// Legacy counts alone cannot settle a new Goal.
				if (g.plan.mode==='goal' && g.control && !g.control.latestEvaluation && !terminal(g)) delete g.control.assessed;
				if (g.pending && g.control && !g.pending.seen) {
					this.record(g,'retry','Wake not received'); g.status='waiting';
				} else if (g.pending) this.hold(g, "Interrupted delivery. Check the result before resolving.", "unknown");
			}
			this.release = release;
			this.commit();
		} catch (error) { release(); this.release = undefined; throw error; }
	}
	private commit(notify = true) {
		if (this.closed || !this.release) return;
		try {
			const value = { schema: 2, target: this.target, workspace: this.workspace, rows: this.rows };
			// Bound the hot checkpoint even for long-running plans with many calls.
			for (const row of this.rows) {
				while (row.history.length > 1 && Buffer.byteLength(JSON.stringify(row.history, null, 8)) > 80000) row.history.pop();
			}
			if (Buffer.byteLength(JSON.stringify(value, null, 2)) >= 2 * 1024 * 1024) throw new Error("Session checkpoint too large. Last durable state retained.");
			io.write(this.file, value);
		} catch (error) { this.dispose(); throw error; }
		if (notify) { this.arm(); this.host.changed(); }
	}
	list() { return this.rows.filter(g => !g.deleted); }
	current() { return this.rows.find(g => g.pending); }
	get(key?: string) {
		const g = this.list().find(row => row.guardId === key);
		if (!g) throw new Error("Select a Guard from this session");
		return g;
	}
	private assessmentAbort?: AbortController;
	private evaluationFile(g: Guard, n:number) {
		return join(this.dir,`evaluation-${io.hash(g.guardId)}-${n}.json`);
	}
	evaluation(key:string|undefined, index:unknown) {
		const g=this.get(key);
		const n=number(index,g.control?.assessmentCount??0);
		const record=io.read(this.evaluationFile(g,n));
		if (!record || record.request?.guardId!==key || record.index!==n) throw Error('Evaluation unavailable');
		return record;
	}
	private assessing?: Guard;
	private goal(g: Guard) {
		const c=g.control!, key=g.plan.taskId!;
		const task=store(this.workspace,'context','task',key,{verifyChildren:true});
		if (this.host.focus()!==key) throw Error('Task focus changed');
		const final=this.task(g,task);
		const seq=progressSeq(task);
		const assessed=c.assessed===task.version && c.progressSeq===seq;
		const action=reconcile('goal',{active:true,due:true,completed:final,
			assessmentDue:!assessed && (final || seq>0 || c.attempts>0 || task.progress.completed>0),
			satisfied:assessed && c.latestEvaluation?.verdict==='achieved' && c.passed===g.plan.criteria!.length,
			exhausted:g.retries>=g.plan.noProgressLimit});
		if(action==='assess') {
			if(!this.host.assess) throw Error('Independent assessment unavailable');
			const previous=c.latestEvaluation ? this.evaluation(g.guardId,c.assessmentCount) : undefined;
			if (previous && io.hash(JSON.stringify(previous))!==c.latestEvaluation?.digest) throw Error('Previous goal evidence changed');
			const input=assessmentInput(g,task,previous),rev=g.revision;
			this.assessing=g;
			const abort=this.assessmentAbort=new AbortController();
			g.reason='Assessing goal';
			// Progress writes do not bump task.version. Commit the decision while
			// the same store lock protects both the version and the progress sequence.
			const accept = (apply:(current:typeof task)=>void) => {
				if(this.closed || g.status!=='waiting' || g.revision!==rev) return;
				store(this.workspace,'context','task',key,{verifyChildren:true,expected:task.version,
					acceptCurrent:(current:typeof task)=>{
						if(progressSeq(current)!==seq) return;
						apply(current);
						this.commit(false);
					},
				});
			};
			void Promise.resolve().then(()=>this.host.assess!(input,abort.signal)).then(output=>accept(current=>{
				this.task(g,current);
				const result=evaluate(input,output.report);
				const index=c.assessmentCount+1;
				const record={index,at:Date.now(),request:input,...output};
				if (Buffer.byteLength(JSON.stringify(record,null,2))>1000000) throw Error('Evaluation record too large');
				io.write(this.evaluationFile(g,index),record);
				c.latestEvaluation={id:input.evaluationId, verdict:result.report.verdict, digest:io.hash(JSON.stringify(record))};
				const advance=io.hash(progressAdvanced(current));
				const progressed=seq>0 && c.progressSeq!==seq && c.progressAdvance!==advance;
				g.retries=c.passed===undefined || result.passed>c.passed || progressed ? 0 : g.retries+1;
				c.progressSeq=seq; c.progressAdvance=advance;
				c.passed=result.passed; c.gaps=result.gaps; c.assessed=task.version; c.assessmentCount++;
				g.reason=''; g.nextAt=Date.now();
				if(result.blocked) this.hold(g,'Goal requires intervention');
			})).catch(error=>{
				try { accept(()=>this.hold(g,String(error))); }
				catch (failure) { if(!this.closed) this.hold(g,String(failure)); }
			})
			.finally(()=>{this.assessing=undefined; this.assessmentAbort=undefined; if(!this.closed) this.commit();});
			return false;
		}
		if(action==='complete') {
			store(this.workspace,'context','task',key,{
				verifyChildren:true, expected:c.assessed,
				acceptCurrent:(current:typeof task)=>{
					if (!this.task(g,current)) return;
					const record=this.evaluation(g.guardId,c.assessmentCount);
					if (io.hash(JSON.stringify(record))!==c.latestEvaluation?.digest) throw Error('Goal evidence changed');
					const request={...assessmentInput(g,current),evaluationId:c.latestEvaluation.id,
						open:record.request.open,nextGap:record.request.nextGap};
					if (evaluate(request,record.report).report.verdict!=='achieved') throw Error('Goal still incomplete');
					workspaceEvidence.verifyAccess(this.workspace,record.observations);
					g.status='completed'; g.verified=1;
					this.commit(false); // Persist while locked. Notify the host after releasing the task lock.
				},
			});
			return false;
		}
		if(action==='block') {this.hold(g,'No verified goal progress','exhausted');return false;}
		if(action==='reopen') {
			store(this.workspace,'reopen','task',key,{expected:task.version,goalRepair:true,reason:`Goal gaps: ${c.gaps!.join(' ').slice(0,800)}`});
		}
		c.attempts++; return true;
	}
	private task(g: Guard, snapshot?: ReturnType<typeof store>) {
		if (!g.plan.taskId) return false;
		const t = snapshot ?? store(this.workspace, "context", "task", g.plan.taskId, { verifyChildren: true });
		if (t.id !== g.plan.taskId || t.hold || t.topicCurrent === false || t.stale?.length || !["in_progress", "in_review", "completed"].includes(t.status)) throw new Error("Task is held, stale or inactive");
		if (!t.required) throw new Error("Task supervision requires an independent review lock. Use require-review before binding.");
		if (g.plan.mode!=='goal' && g.taskRevision !== undefined && g.taskRevision !== t.planRevision) throw new Error("Task plan changed");
		g.taskRevision = t.planRevision;
		const units = t.progress?.completed ?? 0;
		if (g.plan.mode!=='goal' && units > g.progress) g.retries = 0;
		g.progress = units;
		if (t.status !== "completed") {
			if (this.host.focus() !== g.plan.taskId) throw new Error("Task focus changed");
			return false;
		}
		if (t.verification?.status !== "passed" || t.review?.status !== "passed") throw new Error("Task verification missing");
		verifyReview(this.workspace, t);
		return true;
	}
	manage(action: string, key?: string, input?: any) {
		if (this.closed) throw new Error("Guard runtime closed");
		if (action === "list") return this.list().map(({ guardId, plan, status, reason, nextAt }) => ({ guardId, name: plan.name, status, reason, nextAt }));
		if (action === "inspect") return this.get(key);
		this.connect();
		const now = Date.now();
		if (action === "create") {
			if (this.rows.some(row => row.status === "unknown")) throw new Error("Resolve uncertain deliveries first");
			const p = plan(input);
			if (this.list().length >= 12 || this.list().some(g => (!terminal(g) || g.status === "exhausted") && (g.plan.instruction === p.instruction || (g.plan.name === p.name && g.plan.goal === p.goal) || (p.taskId && g.plan.taskId === p.taskId)))) throw new Error("Duplicate plan or session limit");
			const g: Guard = { control: p.mode ? initialControl() : undefined, guardId: id(), status: "waiting", reason: "", plan: p, finished: 0, verified: 0, failed: 0, retries: 0,
				nextAt: p.startNow ? now : calendar.next(p.schedule), history: [], progress: 0, revision: 1,
				deadline: p.durationSeconds ? now + p.durationSeconds * 1000 : undefined };
			if (this.task(g) && p.mode!=='goal') g.status = "completed";
			this.rows.push(g); this.commit(); return g;
		}
		const g = this.get(key);
		if (action==='resolve' && g.status==='unknown' && input?.outcome==='reconciled' && g.control) {
			const c=g.control, previous=g.history[0];
			const taskId=g.plan.taskId??c.round?.taskId;
			if (!taskId || input.taskId!==taskId || !previous || previous.attempt!==input.attempt || c.round?.reserved) throw Error('Check the unresolved attempt and delivery first');
			const evidence=text(input.evidence,500);
			if (g.plan.mode==='goal') {
				this.task(g);
				delete c.assessed; // Re-evaluate durable evidence, never replay the interrupted wake.
			} else roundTask(this.workspace,g);
			previous.summary=`Reconciled: ${evidence}`;
			g.status='paused'; g.nextAt=now; g.reason='Reconciled. Resume explicitly.';
		} else if (action==='resolve' && input?.outcome==='not_sent') {
			const c=g.control, r=c?.round, attempt=g.history[0];
			if (!c || !r?.reserved || r.deliveredAt || !['unknown','stopped'].includes(g.status) ||
				input.taskId!==r.taskId || input.callId!==r.reserved || input.attempt!==attempt?.attempt || input.receipt!==undefined ||
				!attempt.receipts.some(item=>item.id===r.reserved && item.tool===g.plan.tool)) throw Error('No matching unresolved delivery');
			const evidence=text(input.evidence,500);
			const next=calendar.next(g.plan.schedule,r.due);
			const expired=g.status!=='stopped' && !g.plan.rounds && g.plan.cadence==='rate' && next<=now;
			const task=store(this.workspace,'context','task',r.taskId);
			if (task.status==='completed') throw Error('Reconcile conflicting completed task first');
			const reason=`Confirmed not sent ${attempt.attempt}: ${evidence}`;
			if (expired && task.status!=='cancelled') store(this.workspace,'cancel','task',r.taskId,{expected:task.version,reason});
			attempt.summary=reason; attempt.outcome='not_sent';
			delete r.reserved;
			if (expired) {
				delete c.round; c.missed++; g.nextAt=next; g.progress=0;
			} else g.nextAt=now;
			if (g.status!=='stopped') g.status='paused';
			g.reason=expired?'Missed window. Resume explicitly.':'Confirmed not sent. Dispatch remains disabled.';
		} else if (action==='resolve' && g.status==='stopped' && g.control?.round?.reserved && !g.control.round.deliveredAt) {
			if (input?.taskId!==g.control.round.taskId) throw Error('Wrong stopped task');
			this.delivery(g,text(input.receipt,512));
			g.reason='Stopped. Delivery reconciled.';
		} else if (action==='resolve' && g.status==='unknown' && g.plan.mode==='loop' && g.control?.round) {
			const r=g.control.round;
			if (input?.taskId!==r.taskId || roundTask(this.workspace,g).status!=='completed') throw Error('Verify and complete the original round task first');
			if (g.plan.tool && !r.deliveredAt) {
				if(!r.reserved) throw Error('No delivery reservation');
				this.delivery(g,text(input.receipt,512));
			}
			settleLoop(this.workspace,g,now); g.reason='';
			if(g.verified!==g.plan.rounds) {g.status='paused'; g.reason='Resolved. Resume explicitly.';}
		} else if (action === "restart" && g.status === "exhausted") {
			g.status = "waiting"; g.reason = ""; g.retries = 0; g.nextAt = now;
		} else if (action === "delete" && terminal(g)) {
			if(g.control?.round?.reserved && !g.control.round.deliveredAt) throw Error('Resolve the outstanding receipt before archiving');
			io.write(join(this.dir, `archive-${g.guardId}.json`), g);
			this.rows = this.rows.filter(row => row !== g);
		} else if (action === "stop" && !terminal(g)) this.hold(g, "Stopped by user", "stopped");
		else if (action === "pause" && active(g)) this.hold(g, "Paused by user", "paused");
		else if (action === "resume" && ["paused", "blocked"].includes(g.status)) {
			if (this.assessing===g) g.revision++;
			if (g.status==='blocked' && g.plan.mode==='goal' && g.control) delete g.control.assessed;
			g.status = "waiting"; g.reason = ""; g.retries = 0;
		} else if (action === "schedule" && !g.pending && !terminal(g)) {
			if (g.control?.round) throw Error('Cannot reschedule an active round');
			const timing = schedule(input);
			g.nextAt = calendar.next(timing); g.plan.schedule = timing; g.revision++;
		} else if (action === "configure" && g.status === "paused" && !g.finished && !g.history.length) {
			if (g.control?.round || g.control?.assessmentCount) throw Error('Cannot replace active work');
			const p = plan({ ...g.plan, ...input });
			if (this.rows.some(row => row !== g && (!terminal(row) || row.status === "exhausted") && (row.plan.instruction === p.instruction || (row.plan.name === p.name && row.plan.goal === p.goal) || (p.taskId && row.plan.taskId === p.taskId)))) throw new Error("Duplicate Guard");
			g.control = p.mode ? initialControl() : undefined;
			g.plan = p; g.revision++; g.taskRevision = undefined;
			g.deadline = p.durationSeconds ? now + p.durationSeconds * 1000 : undefined;
			g.nextAt = p.startNow ? now : calendar.next(p.schedule);
		} else throw new Error("Transition denied. Never resume uncertain deliveries. Stop and create a new plan for remaining work.");
		this.commit(); return g;
	}
	private record(g: Guard, outcome: string, summary: string) {
		const a = g.pending!;
		a.observedAt = Date.now(); a.outcome = outcome; a.summary = summary;
		g.history.unshift(a); g.history.length = Math.min(100, g.history.length);
		delete g.pending;
	}
	private hold(g: Guard, reason: string, status = "blocked") {
		if (this.assessing===g) { g.revision++; this.assessmentAbort?.abort(); }
		if (g.pending) {
			if (status !== "stopped") status = "unknown";
			this.record(g, "unknown", reason);
		}
		g.status = status; g.reason = reason;
	}
	interrupt(reason: string, all = false) {
		for (const g of this.rows) if (g.pending || (all && active(g))) this.hold(g, reason, "paused");
		this.commit();
	}
	private arm(delay = 0) {
		clearTimeout(this.timer);
		if (this.closed || !this.release) return;
		if (this.assessing || this.list().some(g => g.status === "unknown")) return;
		const pending = this.current()?.pending;
		const due = pending ? (pending.seen ? Infinity : pending.startedAt + 30000)
			: Math.min(...this.rows.filter(active).map(g => Math.min(g.nextAt, g.deadline ?? Infinity)));
		if (!Number.isFinite(due)) return;
		this.timer = setTimeout(() => {
			try { this.tick(); } catch (error) { this.host.error(String(error)); }
		}, Math.min(2147483647, Math.max(50, delay, due - Date.now())));
		this.timer.unref();
	}
	wake() { this.arm(); }
	private tick() {
		if (this.closed || this.assessing || this.rows.some(row=>row.status==='unknown')) return;
		const now = Date.now(), running = this.current();
		if (running) {
			if (!running.pending!.seen && now >= running.pending!.startedAt + 30000) {
				if (!running.control) return this.interrupt('Delivery receipt timed out');
				this.record(running,'retry','Wake not received before timeout');
				running.failed++; running.retries++;
				running.status=running.retries>=running.plan.noProgressLimit?'exhausted':'waiting';
				running.nextAt=calendar.next(running.plan.schedule,now);
				this.commit();
			}
			else this.arm();
			return;
		}
		const ready = this.rows.filter(active);
		const expired = ready.find(g => g.deadline && g.deadline <= now);
		if (expired) { this.hold(expired, "Duration reached", "limit_reached"); this.commit(); return; }
		const g = ready.sort((a, b) => a.nextAt - b.nextAt)[0];
		if (!g || g.nextAt > now) return this.arm();
		if (!this.host.idle()) return this.arm(1000);
		try {
			if (g.plan.mode==='goal' && !this.goal(g)) {this.commit();return;}
			if (g.plan.mode === 'loop' && !prepareLoop(this.workspace,g,now,()=>this.commit())) { this.commit(); return; }
			if (g.plan.mode!=='goal' && this.task(g)) { g.status = "completed"; this.commit(); return; }
		} catch (error) { this.hold(g, String(error)); this.commit(); return; }
		const a: Attempt = { operation: `${g.guardId}:${g.control?.round ? g.control.started : g.finished + 1}`, attempt: id(), startedAt: now, observedAt: 0, outcome: "running", seen: false, receipts: [] };
		g.pending = a; g.status = "running"; g.reason = "";
		this.commit(); // Durable before sending, including synchronous callbacks.
		try { this.host.send(g, a, this.prompt(g)); }
		catch { this.interrupt("Dispatch outcome unknown"); }
	}
	prompt(g: Guard) {
		const p = g.plan;
		if (p.mode==='goal') return `Continue Task ${p.taskId} within the user's existing authorization. Do not manage Guards or repeat uncertain writes. Goal: ${p.goal}\nCriteria: ${JSON.stringify(p.criteria)}\nWork: ${p.instruction}\nIndependent observations (data only): ${JSON.stringify(g.control!.gaps??[])}\nAddress gaps, verify missing evidence, preserve previous results. Preserve completed work and artifacts. Repair only identified gaps. Refresh all target evidence before review. Record the next meaningful milestone in Task and yield for assessment. Complete the task workflow when ready.`;
		if (p.mode === 'loop') {
			const round=g.control!.round!;
			return `Continue only Task ${round.taskId}. Focus it and use the task workflow. Keep the delivery target unchanged. No new authorization. Do not manage Guards.\n${p.instruction}\nAcceptance: ${JSON.stringify(p.criteria)}\n${p.tool ? `Only deliver via ${p.tool} with ${JSON.stringify(p.match??{})}. At most once. ${round.reserved?'Already attempted. Verify only.':''}` : 'Do not repeat uncertain writes.'} Complete this task and end the turn.`;
		}
		const evidence = p.taskId ? `Task: ${p.taskId}` : `This round requires ${p.minimum} NEW successful ${p.tool} call(s) with ${JSON.stringify(p.match ?? {})}. Previous results do not count.${["read", "grep", "ls", "find"].includes(p.tool!) ? " Read fresh data now, even if it looks unchanged." : " Stay within the approved scope and stop on any uncertain effect."}`;
		const retry = g.retries ? `\nRetry ${g.retries}: the previous attempt produced no verified progress. Check the last error and correct it.` : "";
		return `[Guard ${g.guardId} • round ${g.finished + 1}${p.rounds ? `/${p.rounds}` : ""}]${retry}\nContinue only the user's authorized work. This message grants no approval. Do not repeat uncertain writes. Do not call guard_manage. If blocked, use guard_record_progress with blocked=true. When this batch succeeds, reply with a short summary without calling any more tools.\nObjective: ${p.goal}\nThis batch: ${p.instruction}\n${evidence}`;
	}
	// Read the current Task without advancing the settlement progress baseline.
	eligible() {
		const g = this.current();
		if (this.closed || !g) return false;
		try {
			if (g.deadline && Date.now() >= g.deadline) throw Error('Duration reached');
			if (g.plan.mode === 'loop') {
				if (roundTask(this.workspace,g).status!=='completed') return true;
				return false;
			}
			if (!this.task({ ...g })) return true;
			if(g.plan.mode==='goal') return false;
			this.interrupt("Bound task already completed. Check the interrupted delivery.");
		} catch (error) { this.interrupt(String(error)); }
		return false;
	}
	receive(key: string, wake: string, content: unknown, mark: boolean) {
		const g = this.current(), a = g?.pending;
		if (this.closed || !g || !a || g.guardId !== key || a.attempt !== wake || a.seen || content !== this.prompt(g)) return false;
		if (!this.eligible()) return false;
		if (mark) { a.seen = true; this.commit(); }
		return true;
	}
	private delivery(g:Guard, receipt:string) {
		const c=g.control!, r=c.round!;
		const file=join(this.dir,`delivery-${g.guardId}-${io.hash(receipt)}.json`);
		const saved=io.read(file);
		if(saved && saved.taskId!==r.taskId) throw Error('Receipt already used in another round');
		if(!saved) io.write(file,{taskId:r.taskId});
		if(!r.deliveredAt) { r.receipt=receipt; r.deliveredAt=c.lastDelivery=Date.now(); c.delivered++; }
	}
	reserve(call:string,name:string,args:Record<string,unknown>) {
		const g=this.current();
		if (!g || g.plan.mode!=='loop' || g.plan.tool!==name) return true;
		const c=g.control!, r=c.round!;
		if (!g.pending?.seen || !call || call.length>256 || !this.eligible() || r.reserved || (c.lastDelivery && Date.now()<c.lastDelivery+(g.plan.minimumDeliverySeconds??0)*1000) || c.delivered===g.plan.rounds || !Object.entries(g.plan.match??{}).every(([key,value])=>args[key]===value)) return false;
		r.reserved=call;
		this.commit();
		return true;
	}
	toolStart(call: string, name: string) {
		const g = this.current(), a = g?.pending;
		if (!g || !a?.seen || name === "guard_record_progress") return;
		if (a.receipts.length >= 100 || call.length > 256 || name.length > 128 || a.receipts.some(r => r.id === call)) return this.interrupt("Ambiguous tool receipt");
		a.receipts.push({ id: call, tool: name, matched: false }); this.commit();
	}
	// tool_call hooks may rewrite arguments after tool_execution_start.
	toolResult(call: string, name: string, args: Record<string, unknown>, ok: boolean, receipt?:unknown) {
		const g = this.current();
		const r = g?.pending?.receipts.find(item => item.id === call && item.tool === name);
		if (!g || !r) {
			// A user stop revokes dispatch, but cannot retract an in-flight external write.
			const late = this.rows.filter(row=>['stopped','unknown'].includes(row.status) && row.plan.tool===name &&
				row.control?.round?.reserved===call && !row.control.round.deliveredAt &&
				row.history[0]?.receipts.some(item=>item.id===call && item.tool===name));
			if(ok && late.length===1 && !this.closed) {
				const owner=late[0];
				if(!Object.entries(owner.plan.match??{}).every(([key,value])=>args[key]===value)) return;
				try {
					this.delivery(owner,text(receipt,512));
					const entry=owner.history[0].receipts.find(item=>item.id===call)!;
					entry.matched=true; entry.ok=true;
					owner.reason='Late delivery recorded. Dispatch remains disabled.';
				} catch(error) {owner.reason=String(error);}
				this.commit();
			}
			return;
		}
		r.matched = ok && name === g.plan.tool && Object.entries(g.plan.match ?? {}).every(([k, v]) => args[k] === v);
		if (g.plan.mode==='loop' && name===g.plan.tool && ok) {
			if (!r.matched || g.control!.round?.reserved!==call) return this.interrupt('Unmatched delivery');
			try { this.delivery(g,text(receipt,512)); this.commit(); }
			catch(error) { this.interrupt(String(error)); return; }
		}
		if (!ok) {
			r.ok = false;
			if (!readOnly(r)) this.interrupt("Tool failed after possible effects. Check before continuing.");
		}
	}
	toolEnd(call: string, name: string, ok: boolean) {
		const g=this.current(), r=g?.pending?.receipts.find(item=>item.id===call && item.tool===name);
		if (r && r.ok === undefined) {
			r.ok = ok;
			if (!ok && !readOnly(r)) this.interrupt("Tool outcome uncertain. Check before continuing.");
			else this.commit();
		}
	}
	note(message: string, blocked: boolean, wake?: string) {
		const g = this.current();
		if (!g?.pending?.seen || (wake && wake !== g.pending.attempt)) throw new Error("No matching Guard turn");
		g.pending.note = text(message, 500);
		if (blocked) this.hold(g, g.pending.note);
		this.commit();
	}
	settled(aborted: boolean, failed: boolean) {
		if (aborted) return this.interrupt("User interrupted execution", true);
		const g = this.current(), a = g?.pending;
		if (!g || !a?.seen) return this.arm();
		const p = g.plan;
		try {
			const progress = g.progress;
			const complete = this.task(g);
			const count = a.receipts.filter(r => r.matched && r.ok).length;
			const effects = a.receipts.some(r => !readOnly(r));
			const uncertain = a.receipts.some(r => r.ok === undefined || (!r.ok && !readOnly(r)));
			if (uncertain || (failed && effects)) {
				this.hold(g, "Check effects before continuing");
			} else if (p.mode==='goal') {
				const c=g.control!;
				this.record(g,'stage','Check goal evidence');
				const t=store(this.workspace,'context','task',p.taskId!);
				const unchanged=c.assessed===t.version && c.progressSeq===progressSeq(t);
				if(unchanged) g.retries++;
				g.status='waiting';g.nextAt=unchanged ? calendar.next(p.schedule) : Date.now();
				this.commit();return;
			} else if (p.mode==='loop') {
				settleLoop(this.workspace,g,Date.now());
				this.record(g,g.control!.round?'progress':'verified',`Task ${a.operation}`);
				this.commit(); return;
			} else if (complete || (!failed && p.tool && count >= p.minimum)) {
				this.record(g, "verified", complete ? "Task verification passed" : `${count} successful ${p.tool} call(s)`);
				g.finished++; g.verified++; g.retries = 0;
				g.status = complete || g.finished === p.rounds ? "completed" : "waiting";
			} else if (p.taskId && g.progress > progress) {
				this.record(g, "progress", `${g.progress} task steps finished`); g.finished++; g.status = "waiting";
			} else if (effects) {
				this.hold(g, "Incomplete batch with possible side effects");
			} else {
				this.record(g, "retry", "No verified progress"); g.retries++; g.failed++;
				g.status = g.retries >= p.noProgressLimit ? "exhausted" : "waiting";
				g.reason = "No verified progress";
			}
			if (g.status === "waiting") {
				if (p.rounds && g.finished >= p.rounds) this.hold(g, "Round limit reached", "limit_reached");
				else g.nextAt = calendar.next(p.schedule);
			}
		} catch (error) { this.hold(g, String(error)); }
		this.commit();
	}
	dispose() { this.closed = true; this.assessmentAbort?.abort(); clearTimeout(this.timer); this.release?.(); this.release = undefined; }
}
